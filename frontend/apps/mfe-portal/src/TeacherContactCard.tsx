import {useEffect, useState, type FormEvent} from 'react';
import {apiFetch} from '@adaptive-history/shared-types';
import {useAction, useData, Load, Feedback} from '../../shell/src/components/WorkflowUI';
import './TeacherContactCard.css';

type Contact = {contact_phone: string | null};

export default function TeacherContactCard() {
  const contact = useData<Contact>('/api/v1/teacher/contact');
  const action = useAction();
  const [phone, setPhone] = useState('');

  useEffect(() => {
    if (contact.data) setPhone(contact.data.contact_phone || '');
  }, [contact.data]);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void action.run(async () => {
      const normalized=phone.replace(/[\s().-]/g,'');
      if(normalized&&!/^\+?[0-9]{9,15}$/.test(normalized))throw Error('Số điện thoại cần 9–15 chữ số, có thể bắt đầu bằng dấu +.');
      await apiFetch<Contact>('/api/v1/teacher/contact', {
        method: 'PUT',
        body: JSON.stringify({contact_phone: normalized}),
      });
      action.setMessage(phone.trim() ? 'Đã lưu số điện thoại liên hệ.' : 'Đã xóa số điện thoại liên hệ.');
      contact.refresh();
    });
  }

  return <section className="teacher-contact-card">
    <h3>Số điện thoại liên hệ với phụ huynh</h3>
    <p>Phụ huynh đã liên kết với học sinh trong lớp bạn phụ trách sẽ thấy số này. Số dùng để đăng nhập hoặc nhận OTP của tài khoản không được hiển thị ở đây.</p>
    <Load {...contact} />
    <Feedback {...action} />
    <form onSubmit={save}>
      <label>Số điện thoại liên hệ
        <input type="tel" value={phone} onChange={event => setPhone(event.target.value)} autoComplete="tel" inputMode="tel" placeholder="Ví dụ: 0912345678" maxLength={30} aria-describedby="teacher-contact-help" />
      </label>
      <small id="teacher-contact-help">Để trống và lưu nếu bạn không muốn hiển thị số điện thoại.</small>
      <button disabled={action.busy || contact.loading} type="submit">Lưu số liên hệ</button>
    </form>
  </section>;
}
