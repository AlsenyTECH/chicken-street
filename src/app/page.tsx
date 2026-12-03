import React, { Suspense } from "react";
import Navbar from "@/components/Navbar";
import HeroVideo from "@/components/HeroVideo";
import ReelsGallery from "@/components/ReelsGallery";
import MenuSection from "@/components/MenuSection";
import CartDrawer from "@/components/CartDrawer";
import DakarInfoFooter from "@/components/DakarInfoFooter";
import TableParamSync from "@/components/TableParamSync";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#0B0B0C]">
      <Suspense fallback={null}>
        <TableParamSync />
      </Suspense>

      <Navbar />

      <main className="flex-1">
        <HeroVideo />
        <ReelsGallery />
        <MenuSection />
      </main>

      <DakarInfoFooter />
      <CartDrawer />
    </div>
  );
}
