import { useSuspenseQuery } from "@tanstack/react-query";
import { meQueryOptions } from "@/lib/me";

/** Only inside the signed-in area, whose loader has already fetched this. */
export function useMe() {
  return useSuspenseQuery(meQueryOptions).data;
}
