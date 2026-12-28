/** Site-wide configuration. */
export interface SiteSocialConfig {
  bsky?: string;
  linkedin?: string;
  github?: string;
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
