"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, X, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";

import { createClient } from "@/lib/supabase/client";
import styles from "./login.module.css";

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function LoginModal({ isOpen, onClose }: LoginModalProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  
  const router = useRouter();
  const searchParams = useSearchParams();

  // Use shared Supabase client for the browser
  const supabase = createClient();

  // Handle URL errors (e.g. from callback route)
  useEffect(() => {
    const urlError = searchParams.get("error");
    if (urlError) {
      setErrorMsg(urlError.replace(/_/g, " "));
    }
  }, [searchParams]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      console.error("Login failed:", error.message);
      setErrorMsg(error.message);
      setIsLoading(false);
      return;
    }

    setErrorMsg(null);
    setSuccessMsg("Authentication successful! Redirecting...");
    
    // Slight delay so the user can read the success message
    setTimeout(() => {
      const callbackUrl = searchParams.get("callbackUrl") || "/dashboard";
      router.push(callbackUrl);
    }, 1000);
  };

  const handleOAuthLogin = async (provider: string) => {
    console.log(`Initiating ${provider} login via Supabase...`);
    setIsLoading(true);
    setErrorMsg(null);
    
    const { error } = await supabase.auth.signInWithOAuth({
      provider: provider as any,
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      }
    });

    if (error) {
      console.error(`${provider} login failed:`, error.message);
      setErrorMsg(error.message);
      setIsLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div 
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 overflow-hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* Dark overlay to focus on the modal */}
          <div 
            className="absolute inset-0 bg-black/60 backdrop-blur-sm" 
            onClick={onClose}
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-sm"
          >
            <button 
              onClick={onClose}
              className="absolute -top-3 -right-3 p-1.5 rounded-full bg-white text-black hover:bg-gray-200 transition-colors z-20 shadow-md border-2 border-black"
            >
              <X className="w-5 h-5" />
            </button>

            <form onSubmit={handleLogin} className={styles.form}>
              <p>
                Welcome,<span>sign in to continue</span>
              </p>
              
              {errorMsg && (
                <div className="w-full bg-red-500/15 text-red-600 text-sm p-3 rounded-md border border-red-500/20 text-center font-medium">
                  {errorMsg}
                </div>
              )}

              {successMsg && (
                <div className="w-full bg-emerald-500/15 text-emerald-500 text-sm p-3 rounded-md border border-emerald-500/20 text-center font-medium">
                  {successMsg}
                </div>
              )}

              <button type="button" className={styles.oauthButton} onClick={() => handleOAuthLogin('google')} disabled={isLoading}>
                <svg className={styles.icon} viewBox="0 0 24 24">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"></path>
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"></path>
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"></path>
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"></path>
                  <path d="M1 1h22v22H1z" fill="none"></path>
                </svg>
                Continue with Google
              </button>

              <button type="button" className={styles.oauthButton} onClick={() => handleOAuthLogin('github')} disabled={isLoading}>
                <svg className={styles.icon} viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"></path>
                </svg>
                Continue with Github
              </button>

              <div className={styles.separator}>
                <div></div>
                <span>OR</span>
                <div></div>
              </div>

              <div className={styles.inputGroup}>
                <div className={styles.inputLabel}>
                  <label htmlFor="email">Email</label>
                </div>
                <input 
                  type="email" 
                  id="email"
                  placeholder="engineer@company.com" 
                  name="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className={styles.inputGroup}>
                <div className={styles.inputLabel}>
                  <label htmlFor="password">Password</label>
                  <Link href="/auth/reset-password" tabIndex={-1}>Forgot password?</Link>
                </div>
                <input 
                  type="password" 
                  id="password"
                  placeholder="••••••••" 
                  name="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              <button type="submit" className={styles.oauthButton} disabled={isLoading}>
                {isLoading ? (
                  <>
                    <Loader2 className={`${styles.icon} animate-spin`} />
                    Authenticating...
                  </>
                ) : (
                  <>
                    Log in to ProofSec XAI
                    <svg className={styles.icon} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m6 17 5-5-5-5"></path>
                      <path d="m13 17 5-5-5-5"></path>
                    </svg>
                  </>
                )}
              </button>

              <div className={styles.footer}>
                Don't have an account? <a href="mailto:support@proofsec.ai">Request access</a>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
