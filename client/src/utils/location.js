const getCityFromAddress = (address = {}) => {
  return (
    address.city ||
    address.town ||
    address.village ||
    address.county ||
    address.state_district ||
    address.state ||
    ""
  );
};

const reverseGeocode = async (lat, lng) => {
  const response = await fetch(
    `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
    {
      headers: {
        "Accept-Language": "en"
      }
    }
  );

  if (!response.ok) {
    throw new Error("Unable to resolve location.");
  }

  const data = await response.json();
  const city = getCityFromAddress(data.address || {});
  return {
    city,
    label: data.display_name || city || "",
    lat,
    lng
  };
};

export const detectUserLocation = () =>
  new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Geolocation not supported."));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        try {
          const resolved = await reverseGeocode(lat, lng);
          resolve(resolved);
        } catch {
          resolve({
            city: "",
            label: `${lat}, ${lng}`,
            lat,
            lng
          });
        }
      },
      (error) => reject(error),
      {
        enableHighAccuracy: true,
        timeout: 7000,
        maximumAge: 0
      }
    );
  });
