// "PG Diploma in Cardiology" -> "pg-diploma-in-cardiology"
// Lowercase, accents stripped, "&" spelled out, every run of anything that is
// not a letter or digit becomes one hyphen, no hyphens at the ends.
export function slugify(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
