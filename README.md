## [aallam.com](https://aallam.com)

Personal Website, built using [Jekyll](http://jekyllbootstrap.com) with base theme [Indigo](https://github.com/sergiokopplin/indigo).

To run locally:
```
bundle exec jekyll serve --config _config.yml,_config_dev.yml
```

To build and run all checks:
```
npm run check
```

Individual checks are available with `npm run test:plugins` for Ruby plugin tests and `npm run test:unit` for Node tests. Node tests read `_site`, so they require a build first.
