"use client";

import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";

export const CURRENT_NOTICE_VERSION = "v1.0-2026-08-16";

export default function ConsentModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [language, setLanguage] = useState("en");
  const [hasAgreed, setHasAgreed] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const checkConsent = async () => {
      try {
        const response = await fetch(`/api/privacy/consent?noticeVersion=${CURRENT_NOTICE_VERSION}`);
        if (response.ok) {
          const data = await response.json();
          if (!data.consent) {
            setIsOpen(true);
          }
        }
      } catch (error) {
        console.error("Failed to check consent", error);
      } finally {
        setIsLoading(false);
      }
    };

    checkConsent();
  }, []);

  const handleConsent = async () => {
    if (!hasAgreed) return;

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/privacy/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          purpose: "core_platform_operation",
          noticeVersion: CURRENT_NOTICE_VERSION,
          language,
        }),
      });

      if (response.ok) {
        setIsOpen(false);
      }
    } catch (error) {
      console.error("Failed to submit consent", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading || !isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
      <Card className="w-full max-w-2xl shadow-2xl border-primary/20">
        <CardHeader>
          <div className="flex items-center gap-2 mb-2">
            <ShieldCheck className="w-8 h-8 text-primary" />
            <CardTitle className="text-2xl">Privacy Notice & Consent</CardTitle>
          </div>
          <CardDescription>
            In compliance with the Digital Personal Data Protection (DPDP) Act, 2023, please review how we handle your data.
          </CardDescription>
        </CardHeader>
        
        <CardContent className="space-y-4 max-h-[60vh] overflow-y-auto">
          <div className="flex justify-end mb-2">
            <select 
              value={language} 
              onChange={(e) => setLanguage(e.target.value)}
              className="text-sm bg-background border border-input rounded-md px-2 py-1"
            >
              <option value="en">English</option>
              <option value="hi">हिंदी (Hindi)</option>
              {/* DPDP Act requires 22 languages; this is localization-ready for expansion */}
            </select>
          </div>

          <div className="bg-muted p-4 rounded-md space-y-3 text-sm">
            <p><strong>1. Data Collected:</strong> ProofSec XAI processes your email, name, authentication data, organization metadata, and codebase audit logs.</p>
            <p><strong>2. Purpose:</strong> This data is essential to provide security analysis services, maintain platform integrity, and manage your account.</p>
            <p><strong>3. Your Rights:</strong> You have the right to access, export, correct, and erase your personal data. You may also withdraw this consent at any time via Settings.</p>
            <p><strong>4. Age Declaration:</strong> By proceeding, you declare that you are 18 years of age or older. If you are under 18, parental consent is required.</p>
            <p><strong>5. Grievances:</strong> You can contact our Grievance Officer at any time through the Privacy settings dashboard.</p>
          </div>

          <div className="flex items-start gap-2 mt-4 pt-4 border-t">
            <input 
              type="checkbox" 
              id="consent-check" 
              checked={hasAgreed}
              onChange={(e) => setHasAgreed(e.target.checked)}
              className="mt-1"
            />
            <label htmlFor="consent-check" className="text-sm font-medium leading-none">
              I am 18 years or older, and I consent to the processing of my personal data for the core platform operations as described in this notice.
            </label>
          </div>
        </CardContent>

        <CardFooter className="flex justify-between">
          <Button variant="outline" onClick={() => router.push("/login")}>
            Decline & Logout
          </Button>
          <Button 
            onClick={handleConsent} 
            disabled={!hasAgreed || isSubmitting}
          >
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            I Consent
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
