import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

// Auto-opens the enquiry modal once per browser session.
// One sessionStorage flag covers every "don't auto-show again" case:
//   - set when the auto-popup opens (so closing it by X / Esc / backdrop counts as dismissed,
//     and a refresh or another page won't show it again)
//   - set when the enquiry form is submitted successfully from anywhere (modal or Contact page)
// The Navbar "Enquiry Now" button ignores the flag and always opens the modal.

const STORAGE_KEY = 'enquiryPopupShown'
const DELAY_MS = 10_000

// Pages where the form is already inline, so no auto-popup
const EXCLUDED_PATHS = ['/contact']

// sessionStorage can throw (blocked storage, some private modes); treat that as "not shown"
function isDone() {
  try {
    return sessionStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function markEnquiryPopupDone() {
  try {
    sessionStorage.setItem(STORAGE_KEY, '1')
  } catch {
    // ignore: at worst the popup may show again this session
  }
}

// Router matching is case-insensitive and allows a trailing slash, so compare the same way
const isExcluded = (pathname) =>
  EXCLUDED_PATHS.includes(pathname.toLowerCase().replace(/\/+$/, '') || '/')

// `paused`: true while the modal is already open (e.g. opened from the Navbar).
// The 10s timer restarts on each page navigation and is cleared on unmount.
export function useAutoEnquiryPopup({ paused, onShow }) {
  const { pathname } = useLocation()

  useEffect(() => {
    if (paused || isExcluded(pathname) || isDone()) return
    const timer = setTimeout(() => {
      if (isDone()) return
      markEnquiryPopupDone()
      onShow()
    }, DELAY_MS)
    return () => clearTimeout(timer)
  }, [pathname, paused, onShow])
}
