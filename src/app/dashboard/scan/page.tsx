"use client";

import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Routes } from "@/lib/routes";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UploadCloud, Code, Play } from "lucide-react";
import { useRouter } from "next/navigation";
import Editor from "@monaco-editor/react";
import { useTheme } from "next-themes";
import { useReveal } from "@/lib/gsap/hooks";
import { useToast } from "@/components/ui/toast";

export default function ScanPage() {
  const [code, setCode] = useState("// Paste your code here\n\nfunction login(req, res) {\n  const query = 'SELECT * FROM users WHERE username = ' + req.body.username;\n  db.execute(query);\n}");
  const [isScanning, setIsScanning] = useState(false);
  const router = useRouter();
  const { toast } = useToast();
  const { resolvedTheme } = useTheme();
  
  const headerRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useReveal(headerRef, { y: 20, opacity: 0, duration: 0.5 });
  useReveal(cardRef, { y: 30, opacity: 0, duration: 0.6, delay: 0.1 });

  const [activeTab, setActiveTab] = useState("paste");
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setUploadedFile(e.target.files[0]);
    }
  };

  const handleScan = async () => {
    if (activeTab === "paste" && !code.trim()) return;
    if (activeTab === "upload" && !uploadedFile) return;
    
    setIsScanning(true);
    
    try {
      let requestBody: any = {
        language: 'javascript',
      };

      if (activeTab === "paste") {
        requestBody.code = code;
        requestBody.fileName = "pasted-code.js";
      } else if (activeTab === "upload" && uploadedFile) {
        requestBody.fileName = uploadedFile.name;
        
        // Read file locally to bypass Supabase for demo purposes
        const fileContent = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = (e) => resolve(e.target?.result as string);
          reader.onerror = (e) => reject(e);
          reader.readAsText(uploadedFile);
        });
        
        requestBody.code = fileContent;
      }

      const response = await fetch('/api/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody)
      });
      
      const data = await response.json();
      
      if (data.success) {
        // The scan API runs the pipeline and returns data, but does not persist directly (no investigationId)
        // The results are stored in localStorage for the timeline preview flow.
        const scanId = crypto.randomUUID();
        router.push(Routes.scanTimeline(scanId));
        localStorage.setItem(`scanResult_${scanId}`, JSON.stringify(data.data));
      } else {
        console.error("Scan failed:", data.error);
        toast({ variant: "error", title: "Scan failed", description: data.error || "An unexpected error occurred." });
        setIsScanning(false);
      }
    } catch (error: any) {
      console.error("API error:", error);
      toast({ variant: "error", title: "Scan error", description: error.message || "An error occurred during scan." });
      setIsScanning(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div ref={headerRef}>
        <h1 className="text-3xl font-heading font-semibold tracking-tight text-foreground">New Investigation</h1>
        <p className="text-muted-foreground mt-1 text-[15px]">Upload a file or paste code to begin the Explainable AI investigation.</p>
      </div>

      <div ref={cardRef}>
        <Card>
          <CardHeader>
            <CardTitle>Input Source Code</CardTitle>
            <CardDescription>Select how you want to provide code for analysis.</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="paste" className="w-full" onValueChange={setActiveTab}>
              <TabsList className="grid w-full grid-cols-2 mb-6 p-1 bg-surface-active rounded-lg border border-border-subtle">
                <TabsTrigger value="paste" className="rounded-md data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"><Code className="w-4 h-4 mr-2" /> Paste Code</TabsTrigger>
                <TabsTrigger value="upload" className="rounded-md data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"><UploadCloud className="w-4 h-4 mr-2" /> Upload File</TabsTrigger>
              </TabsList>
              
              <TabsContent value="paste" className="space-y-4">
                <div className="border border-border-subtle rounded-lg overflow-hidden h-[450px] shadow-sm">
                  <Editor
                    height="100%"
                    defaultLanguage="javascript"
                    theme={resolvedTheme === "dark" ? "vs-dark" : "light"}
                    value={code}
                    onChange={(val) => setCode(val || "")}
                    options={{
                      minimap: { enabled: false },
                      fontSize: 14,
                      fontFamily: 'var(--font-mono)',
                      padding: { top: 16 },
                      scrollBeyondLastLine: false,
                      smoothScrolling: true,
                    }}
                  />
                </div>
              </TabsContent>
              
              <TabsContent value="upload">
                <div className="border-2 border-dashed border-border-subtle bg-surface-active/50 rounded-xl p-16 text-center hover:bg-surface-hover hover:border-border transition-colors duration-[var(--animate-duration-hover)] cursor-pointer relative group">
                  <input 
                    type="file" 
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                    accept=".zip,.tar.gz,.js,.ts,.py,.go,.java"
                    onChange={handleFileChange}
                  />
                  <UploadCloud className="w-12 h-12 mx-auto text-muted-foreground mb-4 group-hover:scale-110 transition-transform duration-[var(--animate-duration-hover)] ease-[var(--animate-ease-spring)]" />
                  {uploadedFile ? (
                    <h3 className="text-lg font-semibold tracking-tight mb-1 text-foreground">{uploadedFile.name}</h3>
                  ) : (
                    <>
                      <h3 className="text-lg font-semibold tracking-tight mb-1 text-foreground">Drag and drop your files here</h3>
                      <p className="text-[15px] text-muted-foreground">Support for .zip, .js, .ts, .py, .go, .java and more.</p>
                    </>
                  )}
                  <Button variant="secondary" className="mt-6 pointer-events-none">
                    {uploadedFile ? "Change File" : "Browse Files"}
                  </Button>
                </div>
              </TabsContent>
            </Tabs>

            <div className="mt-8 flex justify-end">
              <Button 
                size="lg" 
                onClick={handleScan}
                disabled={isScanning}
                className="shadow-md shadow-foreground/5 hover:-translate-y-0.5 transition-transform"
              >
                {isScanning ? (
                  <span className="flex items-center">
                    <div className="w-4 h-4 border-2 border-background border-t-transparent rounded-full animate-spin mr-2" />
                    Initializing...
                  </span>
                ) : (
                  <span className="flex items-center">
                    <Play className="w-4 h-4 mr-2" /> Start Investigation
                  </span>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
