import { Link } from "@tanstack/react-router";
import { APP_CONFIG } from "@/config/app";
import { LogoMark } from "./Logo";
import { NAV_ITEMS } from "./nav";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-navy-deep">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.4fr_1fr]">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <LogoMark className="size-10" />
            <div>
              <p className="text-lg font-extrabold">{APP_CONFIG.nameAr} | City Eye</p>
              <p className="text-sm text-primary">{APP_CONFIG.sloganAr}</p>
            </div>
          </div>
          <p className="max-w-md text-sm leading-7 text-muted-foreground">
            منصة مجتمعية لرصد مشكلات البنية التحتية مبكرًا، مصممة كنظام متعدد الوكلاء جاهز للربط مع نماذج ذكاء
            اصطناعي حقيقية. مشروع جامعي في هندسة الذكاء الاصطناعي.
          </p>
        </div>
        <nav className="grid grid-cols-2 gap-2 text-sm" aria-label="روابط التذييل">
          {NAV_ITEMS.map((i) => (
            <Link key={i.to} to={i.to} className="text-muted-foreground transition-colors hover:text-primary">
              {i.label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="border-t border-border py-4 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} {APP_CONFIG.nameAr} — بُني بأدوات مفتوحة المصدر · بيانات الخرائط © OpenStreetMap
      </div>
    </footer>
  );
}
