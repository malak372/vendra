const artwork = {
  stores: (
    <>
      <path className="va-art-side" d="m41 26 11-6v23l-11 7z" />
      <path className="va-art-face" d="M13 25h28v25H13z" />
      <path className="va-art-top" d="m10 24 11-11h28l-8 11z" />
      <path className="va-art-side" d="m41 24 8-11 5 8-12 8z" />
      <path className="va-art-pale" d="M10 24h32v5a4 4 0 0 1-8 0 4 4 0 0 1-8 0 4 4 0 0 1-8 0 4 4 0 0 1-8 0z" />
      <path className="va-art-line" d="M19 40h8v10m5-12h5v6h-5zM21 15l-5 7m14-7-5 7m14-7-5 7" />
    </>
  ),
  products: (
    <>
      <path className="va-art-top" d="m11 22 22-12 21 12-22 13z" />
      <path className="va-art-side" d="m32 35 22-13v22L32 57z" />
      <path className="va-art-face" d="m11 22 21 13v22L11 44z" />
      <path className="va-art-pale" d="m19 18 5-3 23 13-6 3z" />
      <path className="va-art-line" d="m17 39 8 5m-8 0 5 3m10-12v22" />
    </>
  ),
  orders: (
    <>
      <path className="va-art-side" d="m20 16 17-7 13 6v33l-11 7-8-4-7 3-4-5z" />
      <path className="va-art-pale" d="m16 16 22-6v37l-5 6-6-3-6 5-5-4z" />
      <path className="va-art-line" d="m22 23 10-3m-10 10 10-3m-10 10 6-2" />
      <circle className="va-art-face" cx="46" cy="38" r="10" />
      <path className="va-art-line" d="m42 38 3 3 5-6" />
    </>
  ),
  tenants: (
    <>
      <path className="va-art-side" d="m45 22 10 6v20l-10 6-12-7V28z" />
      <path className="va-art-top" d="m37 25 8-5 10 8-9 5z" />
      <path className="va-art-face" d="m13 16 18-6v44L13 49z" />
      <path className="va-art-pale" d="m31 10 14 8v36l-14 4z" />
      <path className="va-art-line" d="m18 23 7-2m-7 9 7-2m-7 9 7-2m-3 14v-7m13-20 5 2m-5 6 5 2m-5 6 5 2m9-1 3-2m-3 8 3-2" />
    </>
  ),
  users: (
    <>
      <path className="va-art-side" d="M44 30c7 0 12 5 12 11v8l-20 5V41c0-6 3-11 8-11Z" />
      <circle className="va-art-top" cx="45" cy="22" r="7" />
      <path className="va-art-face" d="M26 32c9 0 16 6 16 14v8L10 50v-6c0-7 7-12 16-12Z" />
      <circle className="va-art-pale" cx="26" cy="22" r="10" />
      <path className="va-art-line" d="M18 45v6m16-3v5" />
    </>
  ),
};

export default function AdminIllustration({ name }) {
  return (
    <svg className="va-admin-illustration" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <ellipse className="va-art-shadow" cx="32" cy="53" rx="24" ry="7" />
      <g className="va-art-object">{artwork[name]}</g>
    </svg>
  );
}
