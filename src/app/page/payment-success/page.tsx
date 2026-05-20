import type { NextPage } from 'next'
import Head from 'next/head'

const PaymentSuccess: NextPage = () => {
    return (
        <div className="container mx-auto p-4 text-center">
            <Head>
                <title>Payment Successful</title>
            </Head>
            <h1 className="mb-4 text-2xl font-bold">ชำระเงินเรียบร้อย</h1>
        </div>
    )
}

export default PaymentSuccess