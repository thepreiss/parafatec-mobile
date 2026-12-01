import { useState, useCallback } from 'react';

/**
 * Utility to convert ArrayBuffer to Base64 string for storage
 */
const bufferToBase64 = (buffer: ArrayBuffer): string => {
  const binary = String.fromCharCode(...new Uint8Array(buffer));
  return window.btoa(binary);
};

/**
 * Utility to convert Base64 string back to ArrayBuffer for WebAuthn API
 */
const base64ToBuffer = (base64: string): ArrayBuffer => {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
};

export const usePasskeys = () => {
  const [isSupported] = useState(() => 
    window.PublicKeyCredential !== undefined &&
    typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
  );

  /**
   * Checks if the device supports biometric/platform authenticators (FaceID, TouchID, etc)
   */
  const checkBiometricAvailability = useCallback(async (): Promise<boolean> => {
    if (!isSupported) return false;
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  }, [isSupported]);

  /**
   * Registers a new biometric credential (Enrollment)
   */
  const registerCredential = useCallback(async (userId: string, userName: string) => {
    if (!isSupported) throw new Error("WebAuthn not supported");

    const challenge = window.crypto.getRandomValues(new Uint8Array(32));
    
    const creationOptions: PublicKeyCredentialCreationOptions = {
      challenge,
      rp: {
        name: "ParaFatec Parking",
        id: window.location.hostname === 'localhost' ? 'localhost' : window.location.hostname,
      },
      user: {
        id: new TextEncoder().encode(userId),
        name: userName,
        displayName: userName,
      },
      pubKeyCredParams: [
        { alg: -7, type: "public-key" }, // ES256
        { alg: -257, type: "public-key" }, // RS256
      ],
      authenticatorSelection: {
        authenticatorAttachment: "platform", // Directs to FaceID/TouchID/Windows Hello
        userVerification: "required",
        residentKey: "required", // Allow login without knowing the username beforehand
      },
      timeout: 60000,
      attestation: "none",
    };

    try {
      const credential = (await navigator.credentials.create({
        publicKey: creationOptions,
      })) as PublicKeyCredential;

      if (!credential) throw new Error("Credential creation failed");

      const response = credential.response as AuthenticatorAttestationResponse;

      const publicKeyBuffer = response.getPublicKey();
      if (!publicKeyBuffer) throw new Error("Could not extract public key from credential");

      return {
        credentialId: bufferToBase64(credential.rawId),
        publicKey: bufferToBase64(publicKeyBuffer),
        transports: response.getTransports ? response.getTransports() : [],
      };
    } catch (err) {
      console.error("Error registering credential:", err);
      throw err;
    }
  }, [isSupported]);

  /**
   * Verifies an existing credential (Authentication/Unlock)
   */
  const authenticate = useCallback(async (allowCredentials?: { id: string }[]) => {
    if (!isSupported) throw new Error("WebAuthn not supported");

    const challenge = window.crypto.getRandomValues(new Uint8Array(32));

    const requestOptions: PublicKeyCredentialRequestOptions = {
      challenge,
      timeout: 60000,
      userVerification: "required",
      rpId: window.location.hostname === 'localhost' ? 'localhost' : window.location.hostname,
      allowCredentials: allowCredentials?.map(c => ({
        id: base64ToBuffer(c.id),
        type: 'public-key',
        transports: ['internal'] as AuthenticatorTransport[],
      })),
    };

    try {
      const assertion = (await navigator.credentials.get({
        publicKey: requestOptions,
      })) as PublicKeyCredential;

      if (!assertion) throw new Error("Authentication failed");

      return {
        credentialId: bufferToBase64(assertion.rawId),
        signature: bufferToBase64((assertion.response as AuthenticatorAssertionResponse).signature),
        clientDataJSON: bufferToBase64(assertion.response.clientDataJSON),
      };
    } catch (err) {
      if ((err as Error).name === 'NotAllowedError') {
        throw new Error("Usuário cancelou a autenticação");
      }
      console.error("Error during authentication:", err);
      throw err;
    }
  }, [isSupported]);

  return {
    isSupported,
    checkBiometricAvailability,
    registerCredential,
    authenticate,
  };
};
