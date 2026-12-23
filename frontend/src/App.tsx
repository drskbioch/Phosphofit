import { useEffect } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import Layout from "./components/Layout";
import Home from "./pages/Home";
import Search from "./pages/Search";
import Browse from "./pages/Browse";
import ProteinPage from "./pages/Protein";
import SitePage from "./pages/Site";
import Checker from "./pages/Checker";
import HowTo from "./pages/HowTo";
import Statistics from "./pages/Statistics";
import Links from "./pages/Links";
import Contact from "./pages/Contact";
import NotFound from "./pages/NotFound";
import { site } from "./config/site";

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  useEffect(() => {
    document.title = `${site.name}: ${site.tagline.toLowerCase()}`;
  }, []);
  return (
    <>
      <ScrollTop />
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="search" element={<Search />} />
          <Route path="browse" element={<Browse />} />
          <Route path="protein/:accession" element={<ProteinPage />} />
          <Route path="site/:accession/:position" element={<SitePage />} />
          <Route path="checker" element={<Checker />} />
          <Route path="how-to-use" element={<HowTo />} />
          <Route path="statistics" element={<Statistics />} />
          <Route path="links" element={<Links />} />
          <Route path="contact" element={<Contact />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </>
  );
}
