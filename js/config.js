// Publika nycklar. Säkerheten ligger i databasens regler (row level security).
export const SUPABASE_URL = 'https://pihjuzqrmojipsiexwru.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_w3hYlEjlwAgUvc8RAxZ1bg_eTdQ3hOb';
// Flygfoto: API nyckel från ArcGIS Location Platform (gratis upp till 2 miljoner kartbilder i månaden).
// Begränsa nyckeln till nosboken.se och sweethillybill.github.io och ge den bara behörighet för baskartor.
export const ESRI_KEY = 'AAPTaCVo82gVPfQf2DmKvLkbYxA..e4gaM_VD7wc5tPdZcnpt5edSGWav6ZfmjWUzvj1wsrhArmJrzokNnL6CCNoyLtDfjuq5svPsg0WEYjm-i2UTQIdTXZCp37_fjm1fBox_BDNKhxmBoX3uKI_j8cpD7dQeNY8RzgYVJkZlin2Ur5Ha82CvFwDO-DPAoNZ0259O4nHgK8w32gHs6Edvs24bjkNA_omBAHTqCpWzINU-chMk9siRF-A4eYGbDSn5iRjmUWNFzK18JtJSPgDnAT2_7237HlBn'; // gäller till cirka 2027-12, förnyas i ArcGIS Location Platform
// Kontaktadress för frågor om personuppgifter, visas i integritetspolicyn.
export const PRIVACY_EMAIL = 'calle@landsbergs.se';
// Publik nyckel för pushnotiser (den privata ligger i Supabase Vault).
export const VAPID_PUBLIC = 'BGTQ-xlFsF1ttiBmmChYyRb_imisXImdADLbk2KTrsoVW61TeuYzpAIwTSrbkFcMDDDjkmCj0eh5jZ00xzK3Mq8';
