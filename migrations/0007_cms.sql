-- CMS tables for Goalkeep's 7 editable website sections, site settings, and uploaded media.

CREATE TABLE cms_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE cms_media (
  id TEXT PRIMARY KEY,
  filename TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  data_base64 TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX cms_media_created_at ON cms_media (created_at);

CREATE TABLE cms_partners (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('org', 'funder')),
  logo_url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  visible INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX cms_partners_order ON cms_partners (kind, sort_order, id);

CREATE TABLE cms_team_members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  bio TEXT NOT NULL,
  photo_url TEXT NOT NULL,
  photo_position TEXT NOT NULL DEFAULT '50% 30%',
  tone TEXT NOT NULL CHECK (tone IN ('gold', 'blue', 'teal', 'coral')) DEFAULT 'gold',
  sort_order INTEGER NOT NULL DEFAULT 0,
  visible INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX cms_team_members_order ON cms_team_members (sort_order, id);

CREATE TABLE cms_banner_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  text TEXT NOT NULL,
  link_label TEXT NOT NULL DEFAULT '',
  link_url TEXT NOT NULL DEFAULT '',
  enabled INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX cms_banner_items_order ON cms_banner_items (sort_order, id);

CREATE TABLE cms_program_dates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  program_key TEXT NOT NULL UNIQUE,
  program_name TEXT NOT NULL,
  cohort_label TEXT NOT NULL,
  deadline_date TEXT NOT NULL DEFAULT '',
  hero_badge TEXT NOT NULL,
  glance_text TEXT NOT NULL,
  primary_cta_label TEXT NOT NULL,
  apply_url TEXT NOT NULL DEFAULT '#contact',
  applications_open INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE cms_newsletter_editions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  edition_key TEXT NOT NULL UNIQUE,
  month TEXT NOT NULL,
  headline TEXT NOT NULL,
  lead TEXT NOT NULL,
  excerpt TEXT NOT NULL,
  cover_url TEXT NOT NULL,
  cover_alt TEXT NOT NULL,
  cover_width INTEGER NOT NULL DEFAULT 1600,
  cover_height INTEGER NOT NULL DEFAULT 1073,
  button_bg TEXT NOT NULL DEFAULT '#F08A78',
  button_fg TEXT NOT NULL DEFAULT '#14131A',
  image_side TEXT NOT NULL CHECK (image_side IN ('left', 'right')) DEFAULT 'left',
  archive_nonprofit_url TEXT NOT NULL,
  archive_funder_url TEXT NOT NULL,
  published INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX cms_newsletter_editions_order ON cms_newsletter_editions (sort_order, id);

CREATE TABLE cms_case_studies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  org TEXT NOT NULL,
  audience TEXT NOT NULL CHECK (audience IN ('np', 'fund', 'eco')),
  service TEXT NOT NULL,
  sector_tags_json TEXT NOT NULL,
  read_time INTEGER NOT NULL DEFAULT 4,
  headline_lead TEXT NOT NULL,
  headline_em TEXT NOT NULL,
  intro TEXT NOT NULL,
  card_json TEXT NOT NULL,
  hero_json TEXT NOT NULL,
  background_json TEXT NOT NULL,
  steps_json TEXT NOT NULL,
  outcomes_json TEXT NOT NULL,
  reinforced_json TEXT NOT NULL,
  testimonial_json TEXT,
  featured_on_home INTEGER NOT NULL DEFAULT 1,
  published INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX cms_case_studies_order ON cms_case_studies (sort_order, id);

CREATE TABLE cms_blog_posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  standfirst TEXT NOT NULL,
  category_label TEXT NOT NULL,
  category_tone TEXT NOT NULL CHECK (category_tone IN ('gold', 'blue', 'teal', 'coral')) DEFAULT 'teal',
  status_label TEXT NOT NULL DEFAULT 'Published',
  read_time TEXT NOT NULL DEFAULT '5 min read',
  meta_title TEXT NOT NULL,
  meta_description TEXT NOT NULL,
  author_json TEXT NOT NULL,
  hero_json TEXT NOT NULL,
  body_json TEXT NOT NULL,
  related_json TEXT NOT NULL,
  published INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX cms_blog_posts_order ON cms_blog_posts (sort_order, id);
