type ModalIconProps = {
  className?: string;
};

export function ModalCloseIcon({ className }: ModalIconProps) {
  return (
    <svg
      className={className}
      viewBox="-1 -1 14 14"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path d="M2.5 2.5L9.5 9.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M9.5 2.5L2.5 9.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function ModalPlusIcon({ className }: ModalIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 14 14"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M8.02344 5.73633C8.03641 5.7493 8.03632 5.77017 8.02344 5.7832L0.556641 13.25C0.550103 13.2565 0.541761 13.2598 0.533203 13.2598L0.509766 13.25C0.496934 13.2371 0.496723 13.2162 0.509766 13.2031L7.97656 5.73633C7.98954 5.72346 8.01045 5.72347 8.02344 5.73633ZM10.1572 3.60352C10.1698 3.61653 10.17 3.63747 10.1572 3.65039L9.08984 4.7168C9.07671 4.7297 9.05579 4.72962 9.04297 4.7168C9.03012 4.70384 9.03013 4.68292 9.04297 4.66992L10.1094 3.60352C10.1224 3.59045 10.1442 3.59045 10.1572 3.60352Z"
        fill="#09090B"
        stroke="#18181B"
      />
    </svg>
  );
}

export function ModalSearchIcon({ className }: ModalIconProps) {
  return (
    <svg
      className={className}
      viewBox="-1 -1 18 18"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M12 12L9.13333 9.13333"
        stroke="currentColor"
        strokeWidth="1.33"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M10.6667 5.33333C10.6667 8.27885 8.27885 10.6667 5.33333 10.6667C2.38781 10.6667 0 8.27885 0 5.33333C0 2.38781 2.38781 0 5.33333 0C8.27885 0 10.6667 2.38781 10.6667 5.33333Z"
        stroke="currentColor"
        strokeWidth="1.33"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ModalLibraryIcon({ className }: ModalIconProps) {
  return (
    <svg
      className={className}
      viewBox="-1 -1 18 18"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path d="M12 2L16 16" stroke="currentColor" strokeWidth="1.33" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 2V16" stroke="currentColor" strokeWidth="1.33" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 4V16" stroke="currentColor" strokeWidth="1.33" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M0 0V16" stroke="currentColor" strokeWidth="1.33" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ModalChevronDownIcon({ className }: ModalIconProps) {
  return (
    <svg
      className={className}
      viewBox="-1 -1 18 18"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M4 6L8 10L12 6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ModalCaretSortIcon({ className }: ModalIconProps) {
  return (
    <svg
      className={className}
      viewBox="-1 -1 18 18"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M5 6L8 3L11 6"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5 10L8 13L11 10"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ModalCheckIcon({ className }: ModalIconProps) {
  return (
    <svg
      className={className}
      viewBox="-1 -1 16 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M2.33337 7.58333L5.33337 10.5833L10.3334 4.58333"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ModalMarkerAutoIcon({ className }: ModalIconProps) {
  return (
    <svg
      className={className}
      viewBox="62 128 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path d="M76.8334 129.633C78.9248 129.226 81.0753 129.226 83.1667 129.633" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M89.3334 132.183C91.1038 133.38 92.6262 134.908 93.8167 136.683" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M96.3667 142.833C96.7744 144.925 96.7744 147.075 96.3667 149.167" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M93.8167 155.333C92.6196 157.104 91.0916 158.626 89.3167 159.817" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M83.1667 162.367C81.0752 162.774 78.9248 162.774 76.8334 162.367" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M70.6667 159.817C68.8962 158.62 67.3739 157.092 66.1834 155.317" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M63.6334 149.167C63.2256 147.075 63.2256 144.925 63.6334 142.833" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M66.1834 136.667C67.3804 134.896 68.9085 133.374 70.6834 132.183" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ModalMarkerStaticIcon({ className }: ModalIconProps) {
  return (
    <svg
      className={className}
      viewBox="62 216 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path d="M63.3333 234H68.3333" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M68.3333 234C68.3333 240.443 73.5567 245.667 80 245.667" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M68.3333 234C68.3333 227.557 73.5567 222.333 80 222.333" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M91.6666 234H96.6666" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M91.6666 234C91.6666 240.443 86.4433 245.667 80 245.667" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M91.6666 234C91.6666 227.557 86.4433 222.333 80 222.333" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M80 217.333V222.333" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M80 245.667V250.667" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M85 234C85 236.761 82.7614 239 80 239C77.2386 239 75 236.761 75 234C75 231.239 77.2386 229 80 229C82.7614 229 85 231.239 85 234Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ModalMarkerABIcon({ className }: ModalIconProps) {
  return (
    <svg
      className={className}
      viewBox="64 304 32 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path d="M75 305.333V334.5C75 335.605 74.561 336.665 73.7796 337.446C72.9982 338.228 71.9384 338.667 70.8333 338.667C69.7283 338.667 68.6685 338.228 67.8871 337.446C67.1057 336.665 66.6667 335.605 66.6667 334.5V305.333" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M93.3333 305.333V334.5C93.3333 335.605 92.8943 336.665 92.1129 337.446C91.3315 338.228 90.2717 338.667 89.1667 338.667C88.0616 338.667 87.0018 338.228 86.2204 337.446C85.439 336.665 85 335.605 85 334.5V305.333" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M65 305.333H76.6667" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M83.3333 305.333H95" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M75 328.667H66.6667" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M93.3333 328.667H85" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
