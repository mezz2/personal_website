import Navbar from "@/components/navbar";
import NotFound from "./(interior)/not-found";

export { metadata } from "./(interior)/not-found";

// Unknown addresses never reach the interior layout, so the navbar is added here.
export default function RootNotFound() {
  return (
    <>
      <Navbar />
      <NotFound />
    </>
  );
}
