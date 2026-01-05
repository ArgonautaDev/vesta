import React from 'react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

export interface ReceiptData {
    orderId?: number;
    customerName: string;
    items: {
        name: string;
        quantity: number;
        price: number;
    }[];
    totalUSD: number;
    totalBS: number;
    exchangeRate: number;
    date: Date;
}

interface ReceiptProps {
    data: ReceiptData | null;
}

export const Receipt = ({ data }: ReceiptProps) => {
    if (!data) return null;

    return (
        <div id="receipt-print-area" className="hidden print:block p-4 max-w-[80mm] mx-auto text-xs font-mono">
            <div className="text-center mb-4">
                <h1 className="text-lg font-bold uppercase">MasaFina</h1>
                <p>J-12345678-9</p>
                <p>Maracaibo, Venezuela</p>
                <p>Tlfn: 0412-1234567</p>
            </div>

            <div className="mb-2 border-b border-black pb-2 border-dashed">
                <p>Fecha: {format(data.date, 'dd/MM/yyyy HH:mm')}</p>
                <p>Cliente: {data.customerName}</p>
                {data.orderId && <p>Orden #: {data.orderId}</p>}
                <p>Tasa BCV: {data.exchangeRate.toFixed(2)}</p>
            </div>

            <div className="mb-2 border-b border-black pb-2 border-dashed">
                <table className="w-full text-left">
                    <thead>
                        <tr>
                            <th className="w-8">Cant.</th>
                            <th>Desc.</th>
                            <th className="text-right">Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        {data.items.map((item, idx) => (
                            <tr key={idx}>
                                <td>{item.quantity}</td>
                                <td className="truncate max-w-[100px]">{item.name}</td>
                                <td className="text-right">${(item.price * item.quantity).toFixed(2)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <div className="flex justify-between font-bold text-sm">
                <span>TOTAL USD:</span>
                <span>${data.totalUSD.toFixed(2)}</span>
            </div>
            <div className="flex justify-between font-bold text-sm mb-4">
                <span>TOTAL BS:</span>
                <span>Bs {data.totalBS.toFixed(2)}</span>
            </div>

            <div className="text-center mt-4 text-[10px]">
                <p>¡Gracias por su compra!</p>
                <p>Sistema MasaFina - v1.0</p>
            </div>
        </div>
    );
};
