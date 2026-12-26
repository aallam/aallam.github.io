# frozen_string_literal: true

require "minitest/autorun"
require "jekyll"
require_relative "../../_plugins/content_visibility"

class ContentVisibilityTest < Minitest::Test
  FakeDocument = Struct.new(:data)
  FakePage = Struct.new(:url, :output_ext)

  def document(attributes)
    FakeDocument.new(attributes)
  end

  def test_visible_excludes_archived_and_unlisted_only_when_true
    refute PublicationVisibility.visible?(document("archived" => true))
    refute PublicationVisibility.visible?(document("unlisted" => true))
    assert PublicationVisibility.visible?(document("archived" => false))
    assert PublicationVisibility.visible?(document("title" => "Published"))
  end

  def test_visible_posts_preserves_order_and_accepts_drops
    first = document("url" => "/first/")
    second = { "url" => "/second/" }
    hidden = { "url" => "/hidden/", "unlisted" => true }

    result = PublicationVisibility.visible_posts([first, hidden, second])

    assert_equal [first, second], result
  end

  def test_related_posts_excludes_current_hidden_and_duplicates_and_respects_limit
    current = document("url" => "/current/", "tags" => %w[jvm java])
    first = document("url" => "/first/", "tags" => %w[jvm kotlin])
    second = document("url" => "/second/", "tags" => %w[java])
    hidden = document("url" => "/hidden/", "tags" => %w[jvm], "archived" => true)
    unrelated = document("url" => "/other/", "tags" => %w[python])
    third = document("url" => "/third/", "tags" => %w[jvm])

    result = PublicationVisibility.related_posts([first, hidden, second, unrelated, third, first], current, 2)

    assert_equal [first, second], result
  end

  def test_related_posts_matches_current_by_url_for_drop_forms
    current = document("url" => "/current/", "tags" => ["jvm"])
    same = document("url" => "/current/", "tags" => ["jvm"])
    other = document("url" => "/other/", "tags" => ["jvm"])

    assert_equal [other], PublicationVisibility.related_posts([same, other], current)
  end

  def test_sitemap_pages_only_includes_indexable_html_pages
    article = document("url" => "/article/", "output_ext" => ".html")
    about = { "url" => "/about/" }
    page_object = FakePage.new("/with-method/", ".html")
    feed = document("url" => "/feed.xml", "output_ext" => ".xml")
    hidden = document("url" => "/hidden/", "output_ext" => ".html", "sitemap" => false)
    noindex = document("url" => "/noindex/", "output_ext" => ".html", "noindex" => true)

    assert_equal(
      [article, about, page_object],
      PublicationVisibility.sitemap_pages([article, about, page_object, feed, hidden, noindex])
    )
  end

  def test_filters_delegate_to_the_module
    filters = Object.new.extend(PublicationVisibilityFilters)
    visible = document("url" => "/visible/", "output_ext" => ".html")

    assert_equal [visible], filters.visible_posts([visible, { "unlisted" => true }])
    assert_equal [visible], filters.sitemap_pages([visible])
  end
end
