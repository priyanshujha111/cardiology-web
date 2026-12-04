import { useCallback, useEffect, useRef, useState } from 'react'
import { Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom'
import Navbar from './components/Navbar.jsx'
import Footer from './components/Footer.jsx'
import EnquiryModal from './components/EnquiryModal.jsx'
import { useAutoEnquiryPopup } from './hooks/useAutoEnquiryPopup.js'
import Breadcrumbs, { BreadcrumbProvider } from './components/Breadcrumbs.jsx'
import Home from './pages/Home.jsx'
import About from './pages/About.jsx'
import Contact from './pages/Contact.jsx'
import CoursesPage from './pages/CoursesPage.jsx'
import CourseDetail from './pages/CourseDetail.jsx'
import DoctorsPage from './pages/DoctorsPage.jsx'
import DoctorProfile from './pages/DoctorProfile.jsx'
import TermsPage from './pages/TermsPage.jsx'
import PrivacyPage from './pages/PrivacyPage.jsx'
import RefundPolicyPage from './pages/RefundPolicyPage.jsx'
import SitemapPage from './pages/SitemapPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import { courseTypeFromSlug, findCourseType, isCoursesListingPath } from './config/courseTypes.js'

function ScrollToTop() {
  const { pathname } = useLocation()
  const previous = useRef(pathname)
  useEffect(() => {
    const from = previous.current
    previous.current = pathname
    // Switching Courses filters (/courses <-> /courses/fellowship) keeps the scroll position
    if (from !== pathname && isCoursesListingPath(from) && isCoursesListingPath(pathname)) return
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

/**
 * /courses and /courses/:slug share one route, so the Courses page stays mounted
 * while the filter changes.
 *   /courses                     -> all courses (old ?type=… links redirect to /courses/<type>)
 *   /courses/fellowship etc.     -> Courses page filtered by type
 *   /courses/Certificate         -> redirects to the lowercase /courses/certificate
 *   /courses/<course-slug>       -> course detail (an unknown slug falls back to /courses)
 */
function CoursesRoute() {
  const { slug } = useParams()
  const { search } = useLocation()

  if (!slug) {
    const params = new URLSearchParams(search)
    if (params.has('type')) {
      const legacyType = findCourseType(params.get('type'))
      params.delete('type')
      const rest = params.toString()
      const pathname = legacyType ? `/courses/${legacyType.slug}` : '/courses'
      return <Navigate to={{ pathname, search: rest ? `?${rest}` : '' }} replace />
    }
    return <CoursesPage />
  }

  if (courseTypeFromSlug(slug)) return <CoursesPage />

  const looseType = findCourseType(slug)
  if (looseType) return <Navigate to={{ pathname: `/courses/${looseType.slug}`, search }} replace />

  return <CourseDetail />
}

function App() {
  // One enquiry modal for the whole site: opened by the Navbar button or the auto-popup
  const [enquiryOpen, setEnquiryOpen] = useState(false)
  const openEnquiry = useCallback(() => setEnquiryOpen(true), [])
  const closeEnquiry = useCallback(() => setEnquiryOpen(false), [])
  useAutoEnquiryPopup({ paused: enquiryOpen, onShow: openEnquiry })

  return (
    <BreadcrumbProvider>
      <ScrollToTop />
      <Navbar onEnquiryClick={openEnquiry} />
      {/* Every page except Home; in normal flow below the sticky Navbar, so nothing overlaps */}
      <Breadcrumbs />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/courses/:slug?" element={<CoursesRoute />} />
        <Route path="/doctors" element={<DoctorsPage />} />
        <Route path="/doctors/:id" element={<DoctorProfile />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/refund-policy" element={<RefundPolicyPage />} />
        <Route path="/sitemap" element={<SitemapPage />} />
        {/* Blog was removed; send old /blog links (and any /blog/...) home */}
        <Route path="/blog/*" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      <Footer />
      <EnquiryModal open={enquiryOpen} onClose={closeEnquiry} />
    </BreadcrumbProvider>
  )
}

export default App
