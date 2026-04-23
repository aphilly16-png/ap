import { z } from "zod";
import { prisma } from "@salvagehire/db";
import type { Tool } from "../types.js";

export const lookupCustomerByEmail: Tool = {
  name: "lookup_customer_by_email",
  description: "Find a customer record by email address.",
  input_schema: z.object({ email: z.string() }),
  handler: async ({ email }) => prisma.customer.findUnique({ where: { email } }),
};

export const lookupVehicleByVrn: Tool = {
  name: "lookup_vehicle_by_vrn",
  description: "Find a vehicle by UK Vehicle Registration Number (VRN).",
  input_schema: z.object({ vrn: z.string() }),
  handler: async ({ vrn }) => prisma.vehicle.findUnique({ where: { vrn: vrn.toUpperCase() } }),
};
