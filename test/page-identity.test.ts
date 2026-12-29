import test from "node:test";
import assert from "node:assert/strict";
import { showsHeaderFor, wrapperClassFor } from "../src/lib/page-identity.ts";

test("wrapper classes preserve post and page route markup", () => {
  assert.equal(wrapperClassFor("post"), "post");
  assert.equal(wrapperClassFor("home"), "page home");
  assert.equal(wrapperClassFor("blog"), "page blog");
  assert.equal(wrapperClassFor("projects"), "page projects");
  assert.equal(wrapperClassFor("tags"), "page tags");
  assert.equal(wrapperClassFor("about"), "page about");
  assert.equal(wrapperClassFor("404"), "page 404");
});

test("header visibility is derived from page kind rather than display title", () => {
  for (const kind of ["home", "blog", "projects", "tags"] as const) {
    assert.equal(showsHeaderFor(kind), true, `${kind} should show the header`);
  }
  for (const kind of ["about", "404", "post"] as const) {
    assert.equal(showsHeaderFor(kind), false, `${kind} should hide the header`);
  }
});
