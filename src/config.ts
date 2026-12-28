/**
 * Site-wide configuration migrated from the legacy Jekyll `_config.yml`.
 *
 * Values intentionally stay in their existing form (including root-relative asset strings without
 * a leading slash) so template markup and public URLs do not change.
 */
export interface SiteSocialConfig {
  facebook?: string;
  twitter?: string;
  mastodon?: string;
  google?: string;
  instagram?: string;
  pinterest?: string;
  bsky?: string;
  linkedin?: string;
  youtube?: string;
  spotify?: string;
  github?: string;
  gitlab?: string;
  docker?: string;
  medium?: string;
  vimeo?: string;
  email?: string;
}

/** Configuration values used by the static site templates and generators. */
export interface SiteConfig {
  title: string;
  name: string;
  authorBio: string;
  description: string;
  url: string;
  picture: string;
  doodle: string;
  externalImage: boolean;
  analyticsGoogle: string | false;
  disqus: string | false;
  social: SiteSocialConfig;
  width: "normal" | "large";
  readTime: boolean;
  showTags: boolean;
  related: boolean;
  animation: boolean;
  showAuthor: boolean;
  about: boolean;
  blog: boolean;
  projects: boolean;
  defaultImage: string;
}

/** The single source of truth for site metadata used during the Astro build. */
export const siteConfig: SiteConfig = {
  title: "Mouaad Aallam",
  name: "Mouaad Aallam",
  authorBio: "Software Engineer",
  description: "Mouaad Aallam's personal website/blog",
  url: "https://aallam.com",
  picture: "assets/images/profile.webp",
  doodle: "./assets/images/doodle/coffee.png",
  externalImage: false,
  analyticsGoogle: "G-EEV09HJQNE",
  disqus: false,
  social: {
    bsky: "aallam.com",
    linkedin: "mouaad",
    github: "aallam",
    email: "mouaad@aallam.com",
  },
  width: "large",
  readTime: true,
  showTags: true,
  related: true,
  animation: true,
  showAuthor: true,
  about: true,
  blog: true,
  projects: false,
  defaultImage: "/assets/images/social-card.png",
};
