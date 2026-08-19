/* ==========================================================================
   WebGrowth AI — Frontend configuration
   Points the frontend at the authentication backend. The API base URL is
   not a secret (it is public by definition) — secrets never live here.
   ========================================================================== */
window.WGA_CONFIG = {
  apiBase: "http://127.0.0.1:4000"
};