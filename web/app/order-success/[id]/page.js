import { redirect } from 'next/navigation';

// Old URL. Orders are only shown on /thankyou, to the browser that placed them.
export default function OrderSuccess() {
  redirect('/thankyou');
}
