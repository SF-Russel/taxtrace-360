import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const session = await auth();
  if (session?.user) redirect("/dashboard");

  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <section className="flex flex-col justify-between bg-[#14261d] px-6 py-10 text-[#f2f5ee] sm:px-10 lg:px-14 lg:py-12">
        <div>
          <p className="font-serif text-2xl tracking-tight">TaxTrace-360</p>
          <p className="mt-2 max-w-sm text-sm text-[#b9c9bd]">
            Geospatial business permit and revenue intelligence
          </p>
        </div>

        <div className="my-14 max-w-xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#9fbaa7]">
            Phase 1 prototype
          </p>
          <h1 className="mt-4 font-serif text-4xl leading-[1.1] sm:text-5xl">
            Local business tax, checked against the ground.
          </h1>
          <p className="mt-6 max-w-lg text-base leading-7 text-[#c6d3c9]">
            TaxTrace-360 compares permit records with what imagery shows, estimates the tax gap,
            and routes every mismatch to a human reviewer. It recommends. People decide.
          </p>
        </div>

        <dl className="grid max-w-lg gap-4 border-t border-[#33493c] pt-6 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-[#93a99a]">Pilot site</dt>
            <dd className="mt-1 text-[#e7ede4]">City of San Fernando, Pampanga</dd>
          </div>
          <div>
            <dt className="text-[#93a99a]">Access</dt>
            <dd className="mt-1 text-[#e7ede4]">BPLO, Treasurer, executives</dd>
          </div>
        </dl>
      </section>

      <section className="flex items-center justify-center px-6 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <p className="font-serif text-xl text-ink lg:hidden">TaxTrace-360</p>
          <h2 className="mt-6 font-serif text-3xl text-ink lg:mt-0">Sign in to the audit workspace</h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            Use the account issued to you by the Business Permits and Licensing Office. Roles are
            assigned by the city, not chosen at sign-in.
          </p>

          <div className="mt-8">
            <LoginForm />
          </div>

          <p className="mt-8 border-t border-line pt-5 text-xs leading-5 text-muted">
            Prototype build for academic review. Data shown in this environment is simulated.
            Never enter real resident information.
          </p>
        </div>
      </section>
    </main>
  );
}
