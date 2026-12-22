"use client";

import Link from "next/link";
import { ChevronRight, LayoutGrid, Menu } from "lucide-react";
import { useState } from "react";
import { CategoryIcon } from "@/components/common/CategoryIcon";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { CategoryNode } from "@/lib/catalog-types";

const href = (c: CategoryNode) => `/danh-muc/${c.slug}`;

/** Menu danh mục trên desktop: dropdown nhiều cấp */
export function CategoryMenuDesktop({ categories }: { categories: CategoryNode[] }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="secondary" size="lg" className="hidden lg:inline-flex">
          <LayoutGrid /> Danh mục
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60">
        {categories.map((c) =>
          c.children.length ? (
            <DropdownMenuSub key={c.id}>
              <DropdownMenuSubTrigger className="gap-2">
                <CategoryIcon name={c.icon} className="size-4 text-muted-foreground" />
                {c.name}
              </DropdownMenuSubTrigger>
              <DropdownMenuPortal>
                <DropdownMenuSubContent className="w-56">
                  <DropdownMenuItem asChild>
                    <Link href={href(c)} className="font-medium">
                      Tất cả {c.name.toLowerCase()}
                    </Link>
                  </DropdownMenuItem>
                  {c.children.map((child) => (
                    <DropdownMenuItem key={child.id} asChild>
                      <Link href={href(child)}>{child.name}</Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuPortal>
            </DropdownMenuSub>
          ) : (
            <DropdownMenuItem key={c.id} asChild>
              <Link href={href(c)} className="gap-2">
                <CategoryIcon name={c.icon} className="size-4 text-muted-foreground" />
                {c.name}
              </Link>
            </DropdownMenuItem>
          ),
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Menu danh mục trên mobile: drawer */
export function CategoryMenuMobile({ categories }: { categories: CategoryNode[] }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon-lg" className="lg:hidden" aria-label="Mở menu danh mục">
          <Menu />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-80 overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Danh mục sản phẩm</SheetTitle>
        </SheetHeader>
        <nav className="flex flex-col px-2 pb-6">
          {categories.map((c) => (
            <div key={c.id} className="border-b py-1 last:border-0">
              <Link
                href={href(c)}
                onClick={close}
                className="flex items-center gap-3 rounded-md px-2 py-2.5 font-medium hover:bg-muted"
              >
                <CategoryIcon name={c.icon} className="size-5 text-primary" />
                <span className="flex-1">{c.name}</span>
                <ChevronRight className="size-4 text-muted-foreground" />
              </Link>
              {c.children.map((child) => (
                <Link
                  key={child.id}
                  href={href(child)}
                  onClick={close}
                  className="block rounded-md py-2 pr-2 pl-10 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  {child.name}
                </Link>
              ))}
            </div>
          ))}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
