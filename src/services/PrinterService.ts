/// <reference types="web-bluetooth" />

export class PrinterService {
    private device: BluetoothDevice | null = null;
    private server: BluetoothRemoteGATTServer | null = null;
    private characteristic: BluetoothRemoteGATTCharacteristic | null = null;

    // Standard ESC/POS service UUIDs
    private static readonly SERVICE_UUID = '000018f0-0000-1000-8000-00805f9b34fb';
    private static readonly CHARACTERISTIC_UUID = '00002af1-0000-1000-8000-00805f9b34fb';

    public async connect(): Promise<boolean> {
        try {
            if (!navigator.bluetooth) {
                throw new Error("Web Bluetooth API não é suportada neste navegador. Tente no Chrome para Android.");
            }

            this.device = await navigator.bluetooth.requestDevice({
                filters: [
                    { services: [PrinterService.SERVICE_UUID] },
                    { namePrefix: 'MPT' }, // Common thermal printer prefix
                    { namePrefix: 'Blue' }
                ],
                optionalServices: [PrinterService.SERVICE_UUID, 'e7810a71-73ae-499d-8c15-faa9aef0c3f2'] // Fallback UUIDs
            });

            this.server = await this.device.gatt?.connect() || null;
            
            if (!this.server) {
                throw new Error("Falha ao conectar ao servidor GATT.");
            }

            // Try standard UUID first
            try {
                const service = await this.server.getPrimaryService(PrinterService.SERVICE_UUID);
                this.characteristic = await service.getCharacteristic(PrinterService.CHARACTERISTIC_UUID);
            } catch (e) {
                // Try fallback logic for generic printers if standard UUID fails
                const services = await this.server.getPrimaryServices();
                if (services.length > 0) {
                    const characteristics = await services[0].getCharacteristics();
                    const writeable = characteristics.find((c: any) => c.properties.write || c.properties.writeWithoutResponse);
                    if (writeable) {
                        this.characteristic = writeable;
                    }
                }
            }

            if (!this.characteristic) {
                throw new Error("Não foi possível encontrar um canal de comunicação válido com a impressora.");
            }

            return true;
        } catch (error) {
            console.error("Printer connection error:", error);
            throw error;
        }
    }

    public async disconnect(): Promise<void> {
        if (this.device?.gatt?.connected) {
            this.device.gatt.disconnect();
        }
        this.device = null;
        this.server = null;
        this.characteristic = null;
    }

    public get isConnected(): boolean {
        return !!this.device?.gatt?.connected && !!this.characteristic;
    }

    private async writeValue(data: Uint8Array): Promise<void> {
        if (!this.isConnected) {
            throw new Error("Impressora não conectada.");
        }
        
        // Split data into chunks if it's too large (BLE MTU limits)
        const chunkSize = 20; 
        for (let i = 0; i < data.length; i += chunkSize) {
            const chunk = data.slice(i, i + chunkSize);
            await this.characteristic!.writeValue(chunk);
        }
    }

    // --- ESC/POS Helpers ---

    public async printText(text: string): Promise<void> {
        const encoder = new TextEncoder();
        // Remove accents to ensure compatibility with basic ESC/POS
        const normalized = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        await this.writeValue(encoder.encode(normalized));
    }

    public async printLine(): Promise<void> {
        await this.printText('\n');
    }

    public async initPrinter(): Promise<void> {
        // ESC @ (Initialize printer)
        await this.writeValue(new Uint8Array([0x1B, 0x40]));
    }

    public async cutPaper(): Promise<void> {
        // GS V 0 (Cut paper)
        await this.writeValue(new Uint8Array([0x1D, 0x56, 0x00]));
    }

    public async setBold(bold: boolean): Promise<void> {
        // ESC E n
        await this.writeValue(new Uint8Array([0x1B, 0x45, bold ? 1 : 0]));
    }

    public async setAlign(align: 'left' | 'center' | 'right'): Promise<void> {
        const n = align === 'left' ? 0 : align === 'center' ? 1 : 2;
        // ESC a n
        await this.writeValue(new Uint8Array([0x1B, 0x61, n]));
    }

    // --- High-level Print Functions ---

    public async printTicket(placa: string, veiculoLabel: string, type: 'ENTRADA' | 'SAIDA', extraInfo?: string): Promise<void> {
        try {
            await this.initPrinter();
            await this.setAlign('center');
            await this.setBold(true);
            
            await this.printText("ESTACIONAMENTO ParaFatec\n");
            await this.setBold(false);
            await this.printText("Av. Paulista, 1234 - Sao Paulo\n");
            await this.printText("--------------------------------\n");
            
            await this.setBold(true);
            await this.printText(`TICKET DE ${type}\n`);
            await this.setBold(false);
            
            await this.printText("--------------------------------\n");
            await this.setAlign('left');
            await this.printText(`DATA/HORA: ${new Date().toLocaleString('pt-BR')}\n`);
            await this.printText(`VEICULO: ${veiculoLabel}\n`);
            
            await this.setAlign('center');
            await this.setBold(true);
            // ESC ! n (Double width and height)
            await this.writeValue(new Uint8Array([0x1B, 0x21, 0x30]));
            await this.printText(`\n${placa}\n\n`);
            // Reset text size
            await this.writeValue(new Uint8Array([0x1B, 0x21, 0x00]));
            
            if (extraInfo) {
                await this.setAlign('left');
                await this.setBold(false);
                await this.printText(`INFO: ${extraInfo}\n`);
            }
            
            await this.printText("--------------------------------\n");
            await this.setAlign('center');
            await this.printText("Obrigado pela preferencia!\n");
            await this.printText("\n\n\n");
            
        } catch (error) {
            console.error("Print error:", error);
            throw error;
        }
    }
}

export const printerService = new PrinterService();
