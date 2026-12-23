import { Link } from "react-router-dom";
import { PageTitle } from "../components/ui";

export default function NotFound() {
  return (
    <div>
      <PageTitle title="Page not found" lead="This address does not match a page of the site." />
      <Link to="/" className="btn btn-primary no-underline">Go to the home page</Link>
    </div>
  );
}
