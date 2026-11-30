import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'একটি অপ্রত্যাশিত ত্রুটি ঘটেছে।'
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6F5FF] text-[#0E0B2B] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#DAD7F5] rounded-2xl p-8 space-y-4">
            <h1 className="font-display font-extrabold text-2xl text-[#1B1464]">
              দুঃখিত, পৃষ্ঠাটি লোড করতে সমস্যা হয়েছে
            </h1>
            <p className="text-sm text-[#55507F] leading-relaxed">
              সার্ভার বা ডেটা সংযোগে সাময়িক সমস্যা দেখা দিয়েছে। অনুগ্রহ করে পুনরায় চেষ্টা করুন।
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-lg bg-[#1B1464] text-white text-sm font-semibold hover:bg-[#0E0B2B] transition-colors"
            >
              পুনরায় লোড করুন
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
