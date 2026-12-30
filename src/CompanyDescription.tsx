import type { Company } from "./layout";
import { Reference } from "./Financials";
import { companyDescription } from "./profile";

export function CompanyDescription({ company }: { company: Company }) {
  return (
    <p>
      {companyDescription(company)}
      {company.blurb?.url && (
        <small>
          {" "}Adapted from <Reference url={company.blurb.url}>Wikipedia</Reference>
          {" · "}
          <Reference url="https://creativecommons.org/licenses/by-sa/4.0/">
            CC BY-SA
          </Reference>
        </small>
      )}
    </p>
  );
}
