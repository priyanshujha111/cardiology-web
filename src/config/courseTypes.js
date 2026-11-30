import { slugify } from '../utils/slugify.js'

// Course type filters on the Courses page.
//   type   the API's own `type` value exactly ("Pg Diploma", not "PG Diploma")
//   slug   the URL segment: /courses/<slug>
//   label  display text (breadcrumbs)
export const COURSE_TYPES = [
  { type: 'Fellowship', slug: 'fellowship', label: 'Fellowship' },
  { type: 'Pg Diploma', slug: 'pg-diploma', label: 'PG Diploma' },
  { type: 'Certificate', slug: 'certificate', label: 'Certificate' },
]

const byType = new Map(COURSE_TYPES.map((t) => [t.type, t]))
const bySlug = new Map(COURSE_TYPES.map((t) => [t.slug, t]))

// The course type for a URL segment (exact, lowercase), or undefined
export function courseTypeFromSlug(slug) {
  return bySlug.get(slug)
}

// Loose match for old or hand-typed values: "Certificate", "PG Diploma",
// "pg-diploma", "Pg%20Diploma" all resolve. Undefined if nothing matches.
export function findCourseType(value) {
  return value ? bySlug.get(slugify(value)) : undefined
}

// URL of the Courses page for a filter: 'All' (or anything unknown) -> /courses
export function coursesPath(type) {
  const entry = byType.get(type)
  return entry ? `/courses/${entry.slug}` : '/courses'
}

// /courses or /courses/<type slug>: the Courses listing, not a course page
export function isCoursesListingPath(pathname) {
  if (pathname === '/courses' || pathname === '/courses/') return true
  const match = /^\/courses\/([^/]+)\/?$/.exec(pathname)
  return Boolean(match && bySlug.has(match[1]))
}
