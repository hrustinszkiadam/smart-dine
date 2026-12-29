export interface Place {
  name: string;
  latitude: number;
  longitude: number;
}

export const googleMapsUrl = ({ latitude, longitude }: Place) =>
  `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query: `${latitude},${longitude}` })}`;

export const appleMapsUrl = ({ name, latitude, longitude }: Place) =>
  `https://maps.apple.com/?${new URLSearchParams({ ll: `${latitude},${longitude}`, q: name })}`;

/** iPads identify themselves as Macs. */
export const isAppleDevice = (userAgent: string) =>
  /iPhone|iPad|iPod|Macintosh/.test(userAgent);
