import { createFileRoute } from "@tanstack/react-router";
import { CarrierApp } from "@/components/carrier/app";

export const Route = createFileRoute("/")({
  component: CarrierApp,
});
