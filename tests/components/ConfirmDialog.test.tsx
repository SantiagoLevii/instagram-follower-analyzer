import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/preact';
import { ConfirmDialog } from '../../src/components/ConfirmDialog';

const baseProps = {
  message: 'Are you sure?',
  detail: 'This is irreversible.',
  onConfirm: vi.fn(),
  onCancel: vi.fn(),
};

describe('ConfirmDialog', () => {
  it('renders message and detail', () => {
    render(<ConfirmDialog {...baseProps} onConfirm={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByText('Are you sure?')).toBeInTheDocument();
    expect(screen.getByText('This is irreversible.')).toBeInTheDocument();
  });

  it('calls onConfirm and onCancel when Confirm button is clicked', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(<ConfirmDialog {...baseProps} onConfirm={onConfirm} onCancel={onCancel} />);
    fireEvent.click(screen.getByText('Confirm'));
    expect(onConfirm).toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalled();
  });

  it('calls only onCancel when Cancel button is clicked', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(<ConfirmDialog {...baseProps} onConfirm={onConfirm} onCancel={onCancel} />);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalled();
  });

  it('closes on ESC key', () => {
    const onCancel = vi.fn();
    render(<ConfirmDialog {...baseProps} onConfirm={vi.fn()} onCancel={onCancel} />);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalled();
  });

  it('confirms on Enter key', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(<ConfirmDialog {...baseProps} onConfirm={onConfirm} onCancel={onCancel} />);
    fireEvent.keyDown(document, { key: 'Enter' });
    expect(onConfirm).toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalled();
  });

  it('closes on backdrop click', () => {
    const onCancel = vi.fn();
    const { container } = render(
      <ConfirmDialog {...baseProps} onConfirm={vi.fn()} onCancel={onCancel} />
    );
    const backdrop = container.querySelector('.ifa-modal-backdrop') as HTMLElement;
    fireEvent.click(backdrop);
    expect(onCancel).toHaveBeenCalled();
  });

  it('does not close when clicking inside the modal', () => {
    const onCancel = vi.fn();
    const { container } = render(
      <ConfirmDialog {...baseProps} onConfirm={vi.fn()} onCancel={onCancel} />
    );
    const modal = container.querySelector('.ifa-modal') as HTMLElement;
    fireEvent.click(modal);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('uses danger variant by default', () => {
    const { container } = render(
      <ConfirmDialog message="X" onConfirm={vi.fn()} onCancel={vi.fn()} />
    );
    expect(container.querySelector('.ifa-btn--danger')).toBeInTheDocument();
  });

  it('uses primary variant when specified', () => {
    const { container } = render(
      <ConfirmDialog message="X" variant="primary" onConfirm={vi.fn()} onCancel={vi.fn()} />
    );
    expect(container.querySelector('.ifa-btn--primary')).toBeInTheDocument();
  });
});
