import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import FloatingParticles from "@/components/ui/FloatingParticles";

export default function NotFound() {
  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center text-white bg-background overflow-hidden dark">
      <FloatingParticles />
      
      <div className="relative z-10 flex flex-col items-center text-center px-6 max-w-lg">
        <div className="w-20 h-20 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-center mb-8 shadow-[0_0_30px_rgba(255,255,255,0.05)]">
          <ShieldAlert className="w-10 h-10 text-white opacity-80" strokeWidth={1.5} />
        </div>
        
        <h1 className="font-sg font-bold text-5xl md:text-7xl mb-4 tracking-tight">404</h1>
        <h2 className="font-jb text-xl md:text-2xl text-[#e6e6e6] mb-6">Page Not Found</h2>
        
        <p className="text-[#949494] mb-10 leading-relaxed font-jb">
          The quadrant you are looking for does not exist in this sector. It may have been relocated, deleted, or you might have entered the wrong coordinates.
        </p>
        
        <Link 
          href="/" 
          className="inline-flex items-center justify-center gap-2 bg-white text-black font-sg font-bold text-[15px] h-12 px-8 rounded-full hover:scale-105 active:scale-[0.98] transition-all duration-300 shadow-xl"
        >
          Return to Headquarters
        </Link>
      </div>
    </div>
  );
}
