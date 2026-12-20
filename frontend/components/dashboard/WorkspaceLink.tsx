import Link from "next/link";
import type { ComponentPropsWithoutRef } from "react";
import { publicDemo } from "@/lib/publicDemo";

type WorkspaceLinkProps = Omit<ComponentPropsWithoutRef<"a">, "href"> & { href: string };

export function WorkspaceLink({ href, ...props }: WorkspaceLinkProps) {
  if (publicDemo) {
    // Each exported route has an index page that the static host can serve directly.
    return <a href={`${href.replace(/\/$/, "")}/`} {...props} />;
  }
  return <Link href={href} {...props} />;
}
