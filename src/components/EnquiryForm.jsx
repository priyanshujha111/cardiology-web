import { useEffect, useId, useRef, useState } from 'react'
import { loadCardiologyCourses } from '../data/courseApi.js'
import { markEnquiryPopupDone } from '../hooks/useAutoEnquiryPopup.js'

// Lead / enquiry form. The ONE place enquiries are sent from. Rendered by:
//   - the Contact page (pages/Contact.jsx)
//   - EnquiryModal (components/EnquiryModal.jsx), opened by the Navbar "Enquiry Now"
//     button and by the auto-popup (hooks/useAutoEnquiryPopup.js)
// Submits to the shared MGA enquiry backend, same request as the Gastroenterology
// ApplyForm (components/CourseDetailParts.jsx).

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
// Optional leading +, then 10–15 digits once spaces, dashes, dots and brackets are removed.
const PHONE_RE = /^\+?\d{10,15}$/

// Same list as the sibling MGA sites.
const QUALIFICATIONS = ['MBBS', 'BDS', 'MD / MS / DNB', 'DM / MCh / DrNB', 'Other']

const EMPTY = { name: '', email: '', phone: '', country: '', course: '', qualification: '' }

function validate({ name, email, phone, country, course, qualification }) {
  const errors = {}
  if (name.trim().length < 2) errors.name = 'Please enter your full name.'
  if (!email.trim()) errors.email = 'Please enter your email address.'
  else if (!EMAIL_RE.test(email.trim())) errors.email = 'Please enter a valid email address.'
  if (!phone.trim()) errors.phone = 'Please enter your mobile number.'
  else if (!PHONE_RE.test(phone.replace(/[\s\-.()]/g, ''))) {
    errors.phone = 'Please enter a valid mobile number (10 to 15 digits).'
  }
  if (country.trim().length < 2) errors.country = 'Please enter your country.'
  if (!course.trim()) errors.course = 'Please choose a course or programme.'
  if (!qualification) errors.qualification = 'Please choose your highest qualification.'
  return errors
}

// Same-origin: Nginx proxies /api/ to the shared backend, which identifies the site
// from the request's Origin/Host. No absolute URL or env variable needed.
const ENQUIRY_URL = '/api/enquiry'
const TIMEOUT_MS = 20_000

const SUCCESS_MESSAGE = 'Thank you, we’ll be in touch. A counsellor will contact you shortly.'
const GENERIC_ERROR = 'Sorry, we could not send your enquiry. Please try again.'
const NETWORK_ERROR =
  'Sorry, we could not send your enquiry. Please check your connection and try again.'

// POSTs the enquiry. Resolves only when the response is 2xx AND the body has success: true;
// otherwise throws an Error whose message is safe to show (the backend's own text if it sent one).
async function submitEnquiry(values, website) {
  // AbortController + setTimeout rather than AbortSignal.timeout(), which older Safari lacks
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  let res
  try {
    res = await fetch(ENQUIRY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        doctor_name: values.name,
        email: values.email,
        mobile_number: values.phone,
        country: values.country,
        course_programme: values.course,
        highest_qualification: values.qualification,
        website, // honeypot value (input is named hp_check_field)
      }),
      signal: controller.signal,
    })
  } catch {
    throw new Error(NETWORK_ERROR) // offline, DNS, or the 20s timeout
  } finally {
    clearTimeout(timer)
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok || data?.success !== true) {
    const backendError = typeof data?.error === 'string' && data.error.trim()
    throw new Error(backendError || GENERIC_ERROR)
  }
}

// Course names from the live course list (same source as the Courses page).
// status: loading | ready | error. On error or an empty list the field becomes a text box.
function useCourseOptions() {
  const [state, setState] = useState({ status: 'loading', titles: [] })

  useEffect(() => {
    let active = true
    loadCardiologyCourses().then(
      (courses) => {
        if (!active) return
        const titles = [...new Set(courses.map((c) => c.title).filter(Boolean))]
        setState({ status: titles.length ? 'ready' : 'error', titles })
      },
      (err) => {
        if (!active) return
        console.error('Could not load courses for the enquiry form:', err)
        setState({ status: 'error', titles: [] })
      },
    )
    return () => {
      active = false
    }
  }, [])

  return state
}

const inputClass = (hasError) =>
  `block w-full rounded-xl border bg-white px-4 py-3 text-base text-slate-800 placeholder:text-slate-400 transition-colors duration-200 focus:outline-none focus:ring-2 sm:text-sm ${
    hasError
      ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
      : 'border-slate-200 focus:border-[#c9a24a] focus:ring-[#c9a24a]/25'
  }`

// Native select with the same look as the inputs, plus a chevron
const selectClass = (hasError, empty) =>
  `${inputClass(hasError)} appearance-none pr-10 ${empty ? 'text-slate-400' : ''}`

function Chevron() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  )
}

function Field({ id, label, error, className = '', children }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-[#0a1428]">
        {label} <span className="text-[#b08a3a]" aria-hidden="true">*</span>
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-xs font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  )
}

// layout="wide" puts fields in two columns from sm up (Contact page); "compact" is one column (modal).
// Fields render in a fixed order: name, email, phone, country, course, qualification.
function EnquiryForm({ layout = 'compact', submitLabel = 'Send Enquiry' }) {
  const baseId = useId()
  const [values, setValues] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState('idle') // idle | sending | success | error
  const [submitError, setSubmitError] = useState('')
  const [website, setWebsite] = useState('') // honeypot: humans never see or fill this
  const sendingRef = useRef(false) // blocks a second submit before the disabled state renders
  const courses = useCourseOptions()

  const id = (name) => `${baseId}-${name}`
  const wide = layout === 'wide'
  const half = wide ? '' : 'sm:col-span-2'

  const update = (e) => {
    const { name, value } = e.target
    setValues((v) => ({ ...v, [name]: value }))
    setErrors((errs) => (errs[name] ? { ...errs, [name]: undefined } : errs))
    if (status === 'success' || status === 'error') {
      setStatus('idle')
      setSubmitError('')
    }
  }

  const control = (name) => ({
    id: id(name),
    name,
    value: values[name],
    onChange: update,
    required: true,
    'aria-required': true,
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': errors[name] ? `${id(name)}-error` : undefined,
  })

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (sendingRef.current) return
    const found = validate(values)
    setErrors(found)
    const firstInvalid = Object.keys(found)[0]
    if (firstInvalid) {
      document.getElementById(id(firstInvalid))?.focus()
      return
    }
    sendingRef.current = true
    setStatus('sending')
    setSubmitError('')
    const payload = Object.fromEntries(
      Object.entries(values).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]),
    )
    try {
      await submitEnquiry(payload, website)
      markEnquiryPopupDone() // no auto-popup for the rest of the session
      setValues(EMPTY)
      setWebsite('')
      setStatus('success')
    } catch (err) {
      // Keep what the visitor typed; the message clears as soon as they edit a field
      setSubmitError(err.message || GENERIC_ERROR)
      setStatus('error')
    } finally {
      sendingRef.current = false
    }
  }

  const sending = status === 'sending'

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-busy={sending}
      className="relative grid grid-cols-1 gap-5 sm:grid-cols-2"
    >
      {/* Honeypot: off-screen and out of the tab order; the API discards submissions that fill it.
          Its name/label avoid words like "website" or "url" so browser autofill and password
          managers leave it alone. The value is sent to the API under the `website` key. */}
      <div aria-hidden="true" className="absolute left-[-9999px] h-px w-px overflow-hidden">
        <label>
          Leave this empty
          <input
            type="text"
            name="hp_check_field"
            tabIndex={-1}
            autoComplete="off"
            data-lpignore="true"
            data-1p-ignore="true"
            data-form-type="other"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </label>
      </div>

      <Field id={id('name')} label="Doctor Name" error={errors.name} className={half}>
        <input
          {...control('name')}
          type="text"
          autoComplete="name"
          placeholder="Dr. Your Name"
          className={inputClass(errors.name)}
        />
      </Field>

      <Field id={id('email')} label="Email" error={errors.email} className={half}>
        <input
          {...control('email')}
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
          className={inputClass(errors.email)}
        />
      </Field>

      <Field id={id('phone')} label="Mobile Number" error={errors.phone} className={half}>
        <input
          {...control('phone')}
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          placeholder="+91 98765 43210"
          className={inputClass(errors.phone)}
        />
      </Field>

      <Field id={id('country')} label="Country" error={errors.country} className={half}>
        <input
          {...control('country')}
          type="text"
          autoComplete="country-name"
          placeholder="e.g. India"
          className={inputClass(errors.country)}
        />
      </Field>

      <Field
        id={id('course')}
        label="Course / Programme"
        error={errors.course}
        className={half}
      >
        {courses.status === 'ready' ? (
          <div className="relative">
            <select {...control('course')} className={selectClass(errors.course, !values.course)}>
              <option value="" disabled>
                Select a course
              </option>
              {courses.titles.map((t) => (
                <option key={t} value={t} className="text-slate-800">
                  {t}
                </option>
              ))}
            </select>
            <Chevron />
          </div>
        ) : (
          <input
            {...control('course')}
            type="text"
            placeholder={
              courses.status === 'loading' ? 'Loading courses…' : 'Which course are you interested in?'
            }
            className={inputClass(errors.course)}
          />
        )}
      </Field>

      <Field
        id={id('qualification')}
        label="Highest Qualification"
        error={errors.qualification}
        className={half}
      >
        <div className="relative">
          <select
            {...control('qualification')}
            className={selectClass(errors.qualification, !values.qualification)}
          >
            <option value="" disabled>
              Select qualification
            </option>
            {QUALIFICATIONS.map((q) => (
              <option key={q} value={q} className="text-slate-800">
                {q}
              </option>
            ))}
          </select>
          <Chevron />
        </div>
      </Field>

      <div className="sm:col-span-2">
        <div aria-live="polite">
          {status === 'success' && (
            <p
              role="status"
              className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
            >
              {SUCCESS_MESSAGE}
            </p>
          )}
          {status === 'error' && (
            <p
              role="alert"
              className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700"
            >
              {submitError}
            </p>
          )}
        </div>
        <button
          type="submit"
          disabled={sending}
          aria-busy={sending}
          className={`inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#c9a24a] px-8 text-sm font-semibold tracking-wide text-[#0a1428] shadow-[0_8px_24px_rgba(201,162,74,0.3)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#d8b25a] hover:shadow-[0_12px_34px_rgba(201,162,74,0.5)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0a1428] focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70 disabled:hover:translate-y-0 ${
            wide ? 'sm:w-auto' : ''
          }`}
        >
          {sending ? (
            <>
              <span
                aria-hidden="true"
                className="h-4 w-4 animate-spin rounded-full border-2 border-[#0a1428]/30 border-t-[#0a1428] motion-reduce:animate-none"
              />
              Sending…
            </>
          ) : (
            submitLabel
          )}
        </button>
      </div>
    </form>
  )
}

export default EnquiryForm
