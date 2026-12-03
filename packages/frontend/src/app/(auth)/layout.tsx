import * as React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { AuthPanel } from '@/components/auth/auth-panel';
import { BrandMark } from '@/components/auth/brand-mark';
import { AppProviders } from '@/components/providers/app-providers';
import { isCloudWeb } from '@/lib/edition';

/** Sign-in, sign-up and reset pages are for people, not search results. */
export const metadata: Metadata = { robots: { index: false, follow: true } };

/**
 * Sign-in family: the form on the canvas the marketing pages use, and on wide screens the blue panel beside it. Phones
 * get the form alone. The cloud edition links back to the public site; the self-hosted build has none.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppProviders>
      <div className="min-h-[100dvh] bg-card lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-3 lg:p-3">
        <div className="flex min-h-[100dvh] flex-col lg:min-h-0">
          <header className="flex h-16 items-center justify-between px-5 sm:px-8">
            <Link href="/" className="flex h-11 items-center"><BrandMark /><span className="sr-only">JantaHR home</span></Link>
            {isCloudWeb && (
              <Link href="/" className="inline-flex h-11 items-center gap-1.5 text-caption text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" aria-hidden />Back to site</Link>
            )}
          </header>
          <main className="flex flex-1 items-center justify-center px-5 py-10 sm:px-8 sm:py-14">
            <div className="w-full max-w-[400px]">{children}</div>
          </main>
          <footer className="px-5 py-6 text-fine text-muted-foreground sm:px-8">Copyright {new Date().getFullYear()} JantaHR.{isCloudWeb && ' Data hosted in India.'}</footer>
        </div>
        <AuthPanel />
      </div>
    </AppProviders>
  );
}
