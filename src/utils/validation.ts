/**
 * Validates a Brazilian license plate.
 * Supports:
 * - Traditional (ABC1234)
 * - Mercosul Car (ABC1D23)
 * - Mercosul Motorcycle (ABC12D3)
 */
export const validatePlate = (plate: string): boolean => {
  const cleanPlate = plate.trim().toUpperCase();
  
  // Traditional: 3 letters, 4 numbers
  const traditionalRegex = /^[A-Z]{3}[0-9]{4}$/;
  
  // Mercosul Car: 3 letters, 1 number, 1 letter, 2 numbers
  const mercosulCarRegex = /^[A-Z]{3}[0-9][A-Z][0-9]{2}$/;
  
  // Mercosul Motorcycle: 3 letters, 2 numbers, 1 letter, 1 number
  const mercosulMotoRegex = /^[A-Z]{3}[0-9]{2}[A-Z][0-9]$/;
  
  return (
    traditionalRegex.test(cleanPlate) || 
    mercosulCarRegex.test(cleanPlate) || 
    mercosulMotoRegex.test(cleanPlate)
  );
};

/**
 * Masks a string as a Brazilian phone or cellphone.
 * If 11 digits, uses (99) 99999-9999.
 * If 10 digits, uses (99) 9999-9999.
 */
export const maskPhone = (v: string): string => {
  const digits = v.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits.length > 0 ? `(${digits}` : '';
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
};

/**
 * Validates Brazilian phone (10 digits) or cellphone (11 digits).
 */
export const validatePhone = (v: string): boolean => {
  const digits = v.replace(/\D/g, '');
  return digits.length === 10 || digits.length === 11;
};
/**
 * Masks a string as a date (DD/MM/YYYY).
 */
export const maskDate = (v: string): string => {
  const digits = v.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
};
