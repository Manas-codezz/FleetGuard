import { registryTruck } from "@/lib/fleetRegistry";
import { readAllPages } from "@/lib/paginatedRecords";
import { apiClient } from "@/services/api";

export type MessageVehicle = { id: string; label: string; driver?: string };

export async function readMessageVehicles(signal: AbortSignal) {
  const [operator, vehicles] = await Promise.all([
    apiClient.getCurrentOperator(),
    readAllPages((page) => apiClient.getVehicles({ page, pageSize: 100, signal })),
  ]);
  return vehicles.filter((vehicle) => vehicle.owner_id === operator.id)
    .map((record): MessageVehicle => {
      const truck = registryTruck(record);
      return { id: truck.id, label: truck.registration.replace(/^SIM-[a-f0-9]{32}-/, "SIM-"), driver: truck.driver };
    });
}
