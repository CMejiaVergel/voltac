import Link from "next/link";
import Image from "next/image";
import { CONTACT, LEGAL_LINKS } from "@/content/services";

export function Pie() {
  return (
    <footer className="pie">
      <Image src="/Logo_fondo_oscuro.png" alt="Voltac Systems" width={180} height={50} />
      <p>{CONTACT.address}</p>
      <ul>
        {LEGAL_LINKS.map((l) => (
          <li key={l.href}>
            <Link href={l.href}>{l.label}</Link>
          </li>
        ))}
      </ul>
    </footer>
  );
}
