# frozen_string_literal: true

require "jekyll"

module PublicationVisibility
  # Return true unless a post is explicitly archived or unlisted.
  def self.visible?(post)
    field(post, "archived") != true && field(post, "unlisted") != true
  end

  def self.visible_posts(posts)
    Array(posts).select { |post| visible?(post) }
  end

  # Return up to limit visible posts sharing a tag with current, preserving input order.
  def self.related_posts(posts, current, limit = 5)
    current_tags = Array(field(current, "tags"))
    current_url = field(current, "url")
    seen_urls = {}

    Array(posts).select do |post|
      next false unless visible?(post)

      url = field(post, "url")
      next false if post.equal?(current) || url == current_url || seen_urls[url]

      tags = Array(field(post, "tags"))
      next false if (tags & current_tags).empty?

      seen_urls[url] = true
    end.first(limit.to_i)
  end

  # Return HTML pages that should appear in the sitemap.
  def self.sitemap_pages(pages)
    Array(pages).select do |page|
      html_page?(page) &&
        field(page, "sitemap") != false &&
        field(page, "noindex") != true
    end
  end

  def self.html_page?(page)
    output_ext = field(page, "output_ext")
    return output_ext == ".html" unless output_ext.nil?

    extension = File.extname(field(page, "url").to_s)
    extension.empty? || extension == ".html"
  end
  private_class_method :html_page?

  def self.field(item, key)
    if item.respond_to?(:data) && item.data.respond_to?(:key?) && item.data.key?(key)
      item.data[key]
    elsif item.respond_to?(key)
      item.public_send(key)
    elsif item.respond_to?(:[]) && !item.is_a?(Struct)
      item[key]
    end
  end
  private_class_method :field
end

module PublicationVisibilityFilters
  # Liquid filter returning only visible posts.
  def visible_posts(posts)
    PublicationVisibility.visible_posts(posts)
  end

  # Liquid filter returning related visible posts for a page.
  def related_posts(posts, current, limit = 5)
    PublicationVisibility.related_posts(posts, current, limit)
  end

  # Liquid filter returning indexable HTML pages for the sitemap.
  def sitemap_pages(pages)
    PublicationVisibility.sitemap_pages(pages)
  end
end

Liquid::Template.register_filter(PublicationVisibilityFilters)
