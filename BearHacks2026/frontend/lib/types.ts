export interface Location {
  id: string;
  name: string;
  city: string;
  address: string;
  coordinates: {
    lat: number;
    lng: number;
  };
  budget: string;
  consensus: string;
  notes: string;
  createdAt: { seconds: number; nanoseconds: number };
}

export interface AppState {
  locations: Location[];
  selectedId: string | null;
  isModalOpen: boolean;
  isProcessing: boolean;
  error: string | null;

  setLocations: (locations: Location[]) => void;
  selectLocation: (id: string | null) => void;
  openModal: () => void;
  closeModal: () => void;
  setProcessing: (v: boolean) => void;
  setError: (msg: string | null) => void;
}
