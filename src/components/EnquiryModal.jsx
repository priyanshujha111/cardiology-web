import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import EnquiryForm from './EnquiryForm.jsx'

// "Enquiry Now" modal opened from the Navbar. Wraps the shared EnquiryForm.
// Closes on Esc, the close button, or a click on the backdrop.
function EnquiryModal({ open, onClose }) {
  const dialogRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const prevFocus = document.activeElement
    dialogRef.current?.querySelector('input, select')?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      prevFocus?.focus?.()
    }
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-[#0a1428]/60 px-4 py-6 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="enquiry-title"
        onClick={(e) => e.stopPropagation()}
        className="relative my-auto w-full max-w-[480px] rounded-[1.75rem] border border-[#c9a24a]/30 bg-white p-6 font-['DM_Sans',sans-serif] text-slate-800 shadow-[0_30px_70px_rgba(10,20,40,0.35)] sm:p-8"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close enquiry form"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition-colors hover:bg-slate-200 hover:text-[#0a1428] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a24a]"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>

        <h2
          id="enquiry-title"
          className="pr-10 font-['Playfair_Display',serif] text-2xl font-bold text-[#0a1428] md:text-3xl"
        >
          Enquire <span className="italic text-[#c9a24a]">Now</span>
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          Share your details and a course counsellor will get back to you.
        </p>
        <div className="mt-6">
          <EnquiryForm layout="compact" />
        </div>
      </div>
    </div>,
    document.body,
  )
}

export default EnquiryModal
