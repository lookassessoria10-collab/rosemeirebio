import { forwardRef, type ButtonHTMLAttributes } from "react";
import Link from "next/link";

type Variant = "primary" | "accent" | "secondary" | "ghost" | "danger";
type Size = "md" | "sm";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-all duration-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55 disabled:active:scale-100 select-none";
const variants: Record<Variant, string> = {
  primary: "bg-brand text-white shadow-soft hover:bg-brand-strong hover:shadow-lift",
  accent: "bg-accent text-white shadow-soft hover:bg-accent-strong hover:shadow-lift",
  secondary: "border border-line-strong/80 bg-surface text-brand-strong hover:border-brand/40 hover:bg-mint",
  ghost: "text-ink hover:bg-mint hover:text-brand-strong",
  danger: "bg-danger text-white hover:bg-[#8f1c13]",
};
const sizes: Record<Size, string> = {
  md: "min-h-11 px-5 text-[15px]",
  sm: "min-h-11 px-4 text-sm sm:min-h-9",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", extra = "") {
  return `${base} ${variants[variant]} ${sizes[size]} ${extra}`;
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", className = "", type = "button", ...rest },
  ref,
) {
  return <button ref={ref} type={type} className={buttonClass(variant, size, className)} {...rest} />;
});

export function ButtonLink({
  href,
  variant = "secondary",
  size = "md",
  className = "",
  children,
  ...rest
}: { href: string; variant?: Variant; size?: Size; className?: string; children: React.ReactNode } & Omit<
  React.AnchorHTMLAttributes<HTMLAnchorElement>,
  "href"
>) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)} {...rest}>
      {children}
    </Link>
  );
}
