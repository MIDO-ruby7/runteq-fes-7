import { describe, expect, it } from "vitest";
import { decideAdminRequest } from "./admin-guard";

describe("admin route guard", () => {
  it("hides the operator UI on the public host unless the session is an admin", () => {
    expect(decideAdminRequest({ host: "fes.example.com", pathname: "/ops", isAdmin: false })).toEqual({
      type: "login",
      next: "/ops",
    });
    expect(decideAdminRequest({ host: "fes.example.com", pathname: "/api/admin/entries", isAdmin: false })).toEqual({
      type: "forbid",
    });
    expect(decideAdminRequest({ host: "fes.example.com", pathname: "/apps", isAdmin: false })).toEqual({
      type: "allow",
    });
    expect(decideAdminRequest({ host: "fes.example.com", pathname: "/ops/questions", isAdmin: true })).toEqual({
      type: "allow",
    });
  });

  it("rewrites an admin subdomain onto /ops and still requires an admin session", () => {
    expect(
      decideAdminRequest({
        host: "admin.example.com:443",
        pathname: "/",
        adminHost: "admin.example.com",
        isAdmin: true,
      }),
    ).toEqual({ type: "rewrite", pathname: "/ops" });
    expect(
      decideAdminRequest({
        host: "admin.example.com",
        pathname: "/entries",
        adminHost: "admin.example.com",
        isAdmin: false,
      }),
    ).toEqual({ type: "login", next: "/entries" });
    expect(
      decideAdminRequest({
        host: "admin.example.com",
        pathname: "/login",
        adminHost: "admin.example.com",
        isAdmin: false,
      }),
    ).toEqual({ type: "allow" });
  });
});
