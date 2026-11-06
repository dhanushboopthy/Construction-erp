import { pageWindow } from "./pageWindow";

describe("pageWindow", () => {
  it("shows every page when there are few", () => {
    expect(pageWindow(1, 3)).toEqual([1, 2, 3]);
  });

  it("keeps the first, the last and the neighbours of the current page", () => {
    expect(pageWindow(1, 25)).toEqual([1, 2, "gap", 25]);
    expect(pageWindow(12, 25)).toEqual([1, "gap", 11, 12, 13, "gap", 25]);
    expect(pageWindow(25, 25)).toEqual([1, "gap", 24, 25]);
  });
});
