# frozen_string_literal: true

require "fileutils"
require "minitest/autorun"
require "tmpdir"
require "jekyll"
require_relative "../../_plugins/auto_post_title_cards"

class AutoPostTitleCardsGeneratorTest < Minitest::Test
  FakePost = Struct.new(:path, :content, :data, :date)
  FakePosts = Struct.new(:docs)
  FakeSite = Struct.new(:source, :config, :posts, :static_files) do
    def in_source_dir(path)
      File.join(source, path)
    end
  end

  def setup
    @temp_dir = Dir.mktmpdir("title-cards")
    @source_dir = File.join(@temp_dir, "source")
    @bin_dir = File.join(@temp_dir, "bin")
    @log_path = File.join(@temp_dir, "rasterizer.log")
    FileUtils.mkdir_p([File.join(@source_dir, "_posts"), @bin_dir])
    @post_path = File.join(@source_dir, "_posts", "2026-12-20-example.md")
    File.write(@post_path, "---\ntitle: Example\n---\nBody\n")
    @post = FakePost.new(
      @post_path,
      "Body",
      { "title" => "Example Title", "description" => "Example description" },
      Time.utc(2026, 12, 20)
    )
    @site = FakeSite.new(@source_dir, { "url" => "https://aallam.com", "read-time" => true }, FakePosts.new([@post]), [])
    write_fake_rasterizer
  end

  def teardown
    FileUtils.remove_entry(@temp_dir)
  end

  def write_fake_rasterizer
    path = File.join(@bin_dir, "rsvg-convert")
    File.write(path, <<~SCRIPT)
      #!/bin/sh
      out=""
      while [ "$#" -gt 0 ]; do
        if [ "$1" = "-o" ]; then
          out="$2"
          shift 2
        else
          shift
        fi
      done
      printf 'png' > "$out"
      printf 'called\\n' >> "$RSVG_LOG"
    SCRIPT
    File.chmod(0o755, path)
  end

  def with_fake_rasterizer
    old_path = ENV["PATH"]
    old_log = ENV["RSVG_LOG"]
    ENV["PATH"] = [@bin_dir, old_path].compact.join(File::PATH_SEPARATOR)
    ENV["RSVG_LOG"] = @log_path
    yield
  ensure
    ENV["PATH"] = old_path
    ENV["RSVG_LOG"] = old_log
  end

  def rasterizer_calls
    File.exist?(@log_path) ? File.readlines(@log_path).length : 0
  end

  def cache_dir
    File.join(@source_dir, ".jekyll-cache", "auto-post-title-cards")
  end

  def test_generates_cards_and_reuses_unchanged_output
    generator = Jekyll::AutoPostTitleCardsGenerator.new({})

    with_fake_rasterizer do
      generator.generate(@site)

      assert_equal 1, rasterizer_calls
      assert File.exist?(File.join(cache_dir, "2026-12-20-example.png"))
      assert_includes File.read(File.join(cache_dir, "2026-12-20-example.svg")), "Example Title"
      assert_equal "/assets/images/generated/posts/2026-12-20-example.png", @post.data["image"]
      assert_equal 1, @site.static_files.length

      png_mtime = File.mtime(File.join(cache_dir, "2026-12-20-example.png"))
      generator.generate(@site)

      assert_equal 1, rasterizer_calls
      assert_equal png_mtime, File.mtime(File.join(cache_dir, "2026-12-20-example.png"))

      @post.data["title"] = "Changed Title"
      generator.generate(@site)

      assert_equal 2, rasterizer_calls
      assert_includes File.read(File.join(cache_dir, "2026-12-20-example.svg")), "Changed Title"
    end
  end

  def test_missing_png_is_rasterized_even_when_svg_is_unchanged
    generator = Jekyll::AutoPostTitleCardsGenerator.new({})

    with_fake_rasterizer do
      generator.generate(@site)
      FileUtils.rm_f(File.join(cache_dir, "2026-12-20-example.png"))
      generator.generate(@site)

      assert_equal 2, rasterizer_calls
      assert File.exist?(File.join(cache_dir, "2026-12-20-example.png"))
    end
  end
end
