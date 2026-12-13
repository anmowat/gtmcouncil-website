"use client";
import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";

export default function Nav() {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <nav className="sticky top-0 z-50 bg-white border-b border-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="shrink-0">
            <Image src="/logo-gtmcouncil.png" alt="GTM Council" width={90} height={90} priority />
          </Link>

          {/* Desktop buttons */}
          <div className="hidden sm:flex items-center gap-2">
            <a
              href="https://gtmcouncil.substack.com/about"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center px-4 py-2 text-sm font-semibold text-white rounded transition-colors"
              style={{ backgroundColor: "#011224" }}
            >
              Subscribe
            </a>
            <a
              href="https://airtable.com/appU94hAvQcQ6XTNO/pag8kIMP7bzMXoQzG/form"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center px-4 py-2 text-sm font-semibold rounded border-2 transition-colors hover:bg-gray-50"
              style={{ borderColor: "#011224", color: "#011224" }}
            >
              Apply
            </a>
            <a
              href="https://www.gtmcouncil.com/members"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white rounded transition-colors"
              style={{ backgroundColor: "#c4921a" }}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="7.5" cy="15.5" r="5.5"/>
                <path d="M21 2l-9.6 9.6"/>
                <path d="M15.5 7.5l3 3L22 7l-3-3"/>
              </svg>
              Members
            </a>
          </div>

          {/* Mobile: hamburger only */}
          <div className="flex sm:hidden items-center" ref={menuRef}>
            <button
              onClick={() => setOpen(!open)}
              aria-label="Open menu"
              className="p-2 rounded-md text-gray-600 hover:bg-gray-100 transition-colors"
            >
              {open ? (
                <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>

            {/* Dropdown */}
            {open && (
              <div className="absolute top-16 right-0 left-0 bg-white border-b border-gray-200 shadow-lg px-4 py-4 flex flex-col gap-3">
                <a
                  href="https://gtmcouncil.substack.com/about"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-center px-4 py-3 text-sm font-semibold text-white rounded transition-colors"
                  style={{ backgroundColor: "#011224" }}
                >
                  Subscribe
                </a>
                <a
                  href="https://airtable.com/appU94hAvQcQ6XTNO/pag8kIMP7bzMXoQzG/form"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-center px-4 py-3 text-sm font-semibold rounded border-2 transition-colors hover:bg-gray-50"
                  style={{ borderColor: "#011224", color: "#011224" }}
                >
                  Apply
                </a>
                <a
                  href="https://www.gtmcouncil.com/members"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-semibold text-white rounded transition-colors"
                  style={{ backgroundColor: "#c4921a" }}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="7.5" cy="15.5" r="5.5"/>
                    <path d="M21 2l-9.6 9.6"/>
                    <path d="M15.5 7.5l3 3L22 7l-3-3"/>
                  </svg>
                  Members
                </a>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
