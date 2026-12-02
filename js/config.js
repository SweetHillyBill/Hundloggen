// Publika nycklar. Säkerheten ligger i databasens regler (row level security).
export const SUPABASE_URL = 'https://pihjuzqrmojipsiexwru.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_w3hYlEjlwAgUvc8RAxZ1bg_eTdQ3hOb';
// Flygfoto: API nyckel från ArcGIS Location Platform (gratis upp till 2 miljoner kartbilder i månaden).
// Begränsa nyckeln till nosboken.se och sweethillybill.github.io och ge den bara behörighet för baskartor.
export const ESRI_KEY = 'AAPTa5_UoQS8W2MWNUns3ARgijQ..IhzUQeh6Qi4-yrCK9_mtk2t0FS7BnFSmg-Z9dKUiKaSM0ArEi_A6jfhA7xowIWUSjt8c2Ey_h6MDRqq9j4HBQ72YKjMy8h6WAVkU9f2V-ufXgKZ_D7ZUoTpFblCkKlgXrHOKJbMzFakWectDAtiWx7taBjeXjy1JtwQ1r_8ggSrtm8ihX7DgjwQ8xbfyUxLn3AjXzxSKCy1D81WwL74mUcrWzMK4OLvsx1hxcvge_QZY8DGopt_0NmueAT1_7237HlBn'; // gäller till cirka 2027-12, förnyas i ArcGIS Location Platform
// Kontaktadress för frågor om personuppgifter, visas i integritetspolicyn.
export const PRIVACY_EMAIL = 'calle@landsbergs.se';
// Publik nyckel för pushnotiser (den privata ligger i Supabase Vault).
export const VAPID_PUBLIC = 'BGTQ-xlFsF1ttiBmmChYyRb_imisXImdADLbk2KTrsoVW61TeuYzpAIwTSrbkFcMDDDjkmCj0eh5jZ00xzK3Mq8';
