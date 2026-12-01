import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { publishBucket } from "../lib/publishTarget.ts";

describe("publishBucket (Req 14.6)", () => {
  it("real database: the configured bucket", () => {
    assert.equal(publishBucket("ondesta", "ondesta"), "ondesta");
    assert.equal(publishBucket("ondesta", "ondesta-test"), "ondesta-test"); // allowed: real data to the test bucket
    assert.equal(publishBucket("ondesta", undefined), null);
  });
  it("any other database never reaches the public bucket", () => {
    assert.equal(publishBucket("ondesta_sample", "ondesta"), "ondesta-test"); // .env.local says ondesta
    assert.equal(publishBucket("ondesta_sample", undefined), "ondesta-test");
    assert.equal(publishBucket("ondesta_test", " ondesta "), "ondesta-test");
    assert.equal(publishBucket("ondesta_sample", "outro-bucket"), "outro-bucket");
  });
});
