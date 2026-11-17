import { ClipboardList, MessagesSquare, PawPrint, Sprout } from "lucide-react";
import type { ReactNode } from "react";
import styles from "./AuthLayout.module.css";

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  /** Small line under the card, e.g. a link to the other page. */
  footer?: ReactNode;
}

const HIGHLIGHTS = [
  { icon: PawPrint, text: "Every pet’s profile in one place" },
  { icon: ClipboardList, text: "Health history your vet can see" },
  { icon: MessagesSquare, text: "Message and book your care team" },
];

/** The frame around the sign-in and register pages: a green brand panel beside the form. */
export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className={styles.page}>
      <div className={styles.brandPanel}>
        <div className={styles.brand}>
          <Sprout size={30} strokeWidth={1.6} aria-hidden="true" />
          <span>fern</span>
        </div>

        <div>
          <p className={styles.tagline}>Every kind of companion.</p>
          <p className={styles.taglineSub}>A little more connected. A little better cared for.</p>
          <ul className={styles.highlights}>
            {HIGHLIGHTS.map(({ icon: Icon, text }) => (
              <li key={text} className={styles.highlight}>
                <span className={styles.highlightIcon} aria-hidden="true">
                  <Icon size={18} strokeWidth={1.6} />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <main className={styles.formColumn}>
        <div className={styles.formWrap}>
          <div className={styles.mobileBrand}>
            <Sprout size={26} strokeWidth={1.6} aria-hidden="true" />
            <span>fern</span>
          </div>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.subtitle}>{subtitle}</p>
          <div className={styles.card}>{children}</div>
          {footer ? <p className={styles.footer}>{footer}</p> : null}
        </div>
      </main>
    </div>
  );
}
