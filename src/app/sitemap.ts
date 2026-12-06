import type { MetadataRoute } from "next";
import { getProjects } from "@/lib/projects";
import { getBlogs } from "@/lib/blogs";
import { getStories } from "@/lib/stories";
import { getToys } from "@/lib/toys";
import { memories } from "@/data/memories";
import { profile } from "@/data/profile";

export default function sitemap(): MetadataRoute.Sitemap {
  const projects = getProjects().map((project) => ({
    url: `${profile.url}/projects/${project.slug}`,
    lastModified: new Date(),
    changeFrequency: "monthly" as const,
    priority: 0.8,
  }));

  const blogs = getBlogs().map((blog) => ({
    url: `${profile.url}/blogs/${blog.slug}`,
    lastModified: new Date(blog.date),
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  const stories = getStories().map((story) => ({
    url: `${profile.url}/stories/${story.slug}`,
    lastModified: new Date(story.date),
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  const toys = getToys().map((toy) => ({
    url: `${profile.url}/projects/toys/${toy.slug}`,
    lastModified: new Date(),
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  return [
    {
      url: profile.url,
      lastModified: new Date(),
      changeFrequency: "weekly" as const,
      priority: 1,
    },
    {
      url: `${profile.url}/projects`,
      lastModified: new Date(),
      changeFrequency: "weekly" as const,
      priority: 0.9,
    },
    {
      url: `${profile.url}/open-source`,
      lastModified: new Date(),
      changeFrequency: "weekly" as const,
      priority: 0.9,
    },
    {
      url: `${profile.url}/blogs`,
      lastModified: new Date(),
      changeFrequency: "weekly" as const,
      priority: 0.9,
    },
    {
      url: `${profile.url}/stories`,
      lastModified: new Date(),
      changeFrequency: "weekly" as const,
      priority: 0.9,
    },
    {
      url: `${profile.url}/slides`,
      lastModified: new Date(),
      changeFrequency: "monthly" as const,
      priority: 0.8,
    },
    ...memories.map((memory) => ({
      url: `${profile.url}/slides/${memory.slug}`,
      lastModified: new Date(memory.published),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    {
      url: `${profile.url}/travels`,
      lastModified: new Date(),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    },
    {
      url: `${profile.url}/carry`,
      lastModified: new Date(),
      changeFrequency: "monthly" as const,
      priority: 0.6,
    },
    {
      url: `${profile.url}/rss.xml`,
      lastModified: new Date(),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    },
    ...projects,
    ...toys,
    ...blogs,
    ...stories,
  ];
}
